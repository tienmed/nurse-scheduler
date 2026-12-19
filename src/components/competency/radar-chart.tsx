"use client";

import React from "react";
import type { CompetencyDomainCode, CompetencyRadarScores } from "@/lib/types";

interface CompetencyRadarChartProps {
  current: CompetencyRadarScores;
  previous?: CompetencyRadarScores | null;
  previousLabel?: string;
  mode: "nurse" | "manager";
  weakDomains?: CompetencyDomainCode[];
  focusDomains?: CompetencyDomainCode[];
  missingDomains?: CompetencyDomainCode[];
  size?: number;
  className?: string;
}

const AXES: Array<{ code: CompetencyDomainCode; label: string; subLabel: string }> = [
  { code: "C1", label: "Giao tiếp KH", subLabel: "Khách hàng" },
  { code: "C2", label: "Đồng nghiệp", subLabel: "Phối hợp" },
  { code: "C3", label: "Cấp trên/BS", subLabel: "SBAR & Báo cáo" },
  { code: "P1", label: "Vị trí chính", subLabel: "Chuyên môn" },
  { code: "P2", label: "Vị trí lân cận", subLabel: "Liên khâu" },
  { code: "P3", label: "An toàn & Hỗ trợ", subLabel: "Liên quan" },
];

const MAX_LEVEL = 5;
const RINGS = [1, 2, 3, 4, 5];

function polarToCartesian(
  cx: number,
  cy: number,
  radius: number,
  angleIndex: number,
  total: number,
) {
  const angle = (Math.PI * 2 * angleIndex) / total - Math.PI / 2;
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  };
}

function buildPolygonPoints(
  scores: CompetencyRadarScores,
  cx: number,
  cy: number,
  maxRadius: number,
): string {
  return AXES.map((axis, idx) => {
    const raw = Number(scores[axis.code] ?? 1);
    const clamped = Math.max(0.5, Math.min(MAX_LEVEL, Number.isFinite(raw) ? raw : 1));
    const r = (clamped / MAX_LEVEL) * maxRadius;
    const { x, y } = polarToCartesian(cx, cy, r, idx, AXES.length);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
}

/**
 * [QWEN3] Biểu đồ Radar 6 trục cho Khung Năng Lực Điều Dưỡng Ngoại Trú (5 bậc Benner).
 * - Chế độ "nurse": Ẩn hoàn toàn con số điểm/bậc, chỉ thể hiện hình dáng mở rộng theo thời gian.
 * - Chế độ "manager": Hiển thị đầy đủ 5 vòng Benner, chỉ số từng trục và đánh dấu miền đang thúc đẩy.
 */
export function CompetencyRadarChart({
  current,
  previous = null,
  previousLabel,
  mode,
  weakDomains = [],
  focusDomains = [],
  missingDomains = [],
  size = 310,
  className = "",
}: CompetencyRadarChartProps) {
  const padX = 118;
  const padY = 56;
  const viewWidth = size + padX * 2;
  const viewHeight = size + padY * 2;
  const cx = viewWidth / 2;
  const cy = viewHeight / 2;
  const maxRadius = size * 0.42;
  const weakSet = new Set(weakDomains);
  const focusSet = new Set(focusDomains);
  const missingSet = new Set(missingDomains);

  const currentPoints = buildPolygonPoints(current, cx, cy, maxRadius);
  const previousPoints = previous ? buildPolygonPoints(previous, cx, cy, maxRadius) : null;

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <svg
        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
        className="w-full max-w-[460px] h-auto select-none"
        role="img"
        aria-label="Biểu đồ radar 6 miền năng lực điều dưỡng"
      >
        {/* 5 vòng lục giác đồng tâm */}
        {RINGS.map((ring) => {
          const r = (ring / MAX_LEVEL) * maxRadius;
          const ringPoints = AXES.map((_, idx) => {
            const p = polarToCartesian(cx, cy, r, idx, AXES.length);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(" ");
          return (
            <polygon
              key={ring}
              points={ringPoints}
              fill={ring % 2 === 0 ? "rgba(20, 184, 166, 0.03)" : "none"}
              stroke="rgba(148, 163, 184, 0.35)"
              strokeWidth={ring === MAX_LEVEL ? 1.2 : 0.8}
            />
          );
        })}

        {/* Các trục nối từ tâm */}
        {AXES.map((axis, idx) => {
          const end = polarToCartesian(cx, cy, maxRadius, idx, AXES.length);
          const isHighlighted =
            (mode === "manager" && weakSet.has(axis.code)) ||
            (mode === "nurse" && focusSet.has(axis.code) && !missingSet.has(axis.code));
          return (
            <line
              key={axis.code}
              x1={cx}
              y1={cy}
              x2={end.x}
              y2={end.y}
              stroke={isHighlighted ? "rgba(245, 158, 11, 0.65)" : "rgba(148, 163, 184, 0.4)"}
              strokeWidth={isHighlighted ? 1.5 : 1}
              strokeDasharray={isHighlighted ? "3 3" : undefined}
            />
          );
        })}

        {/* Số bậc 1..5 trên trục dọc (chỉ hiện ở chế độ Quản lý) */}
        {mode === "manager" &&
          RINGS.map((ring) => {
            const r = (ring / MAX_LEVEL) * maxRadius;
            return (
              <text
                key={`lvl-${ring}`}
                x={cx + 5}
                y={cy - r + 3}
                fontSize="9"
                fill="#64748b"
                fontFamily="var(--font-plex-mono), monospace"
              >
                B{ring}
              </text>
            );
          })}

        {/* Lớp kỳ trước (diễn tiến thời gian) */}
        {previousPoints && (
          <polygon
            points={previousPoints}
            fill="rgba(148, 163, 184, 0.14)"
            stroke="#94a3b8"
            strokeWidth={1.8}
            strokeDasharray="5 4"
          />
        )}

        {/* Lớp hiện tại (màu Teal chủ đạo) */}
        <polygon
          points={currentPoints}
          fill="rgba(20, 184, 166, 0.24)"
          stroke="#0d9488"
          strokeWidth={2.5}
          strokeLinejoin="round"
        />

        {/* Chấm nút trên 6 trục */}
        {AXES.map((axis, idx) => {
          const raw = Number(current[axis.code] ?? 1);
          const clamped = Math.max(0.5, Math.min(MAX_LEVEL, Number.isFinite(raw) ? raw : 1));
          const r = (clamped / MAX_LEVEL) * maxRadius;
          const p = polarToCartesian(cx, cy, r, idx, AXES.length);
          const isMissing = missingSet.has(axis.code);
          const isHighlighted =
            !isMissing &&
            ((mode === "manager" && weakSet.has(axis.code)) ||
              (mode === "nurse" && focusSet.has(axis.code)));
          return (
            <circle
              key={`dot-${axis.code}`}
              cx={p.x}
              cy={p.y}
              r={isHighlighted ? 4.8 : 4.2}
              fill={isMissing ? "#ffffff" : isHighlighted ? "#f59e0b" : "#0d9488"}
              stroke={isMissing ? "#94a3b8" : "#ffffff"}
              strokeWidth={1.8}
              strokeDasharray={isMissing ? "2 1.5" : undefined}
            />
          );
        })}

        {/* Nhãn 6 trục */}
        {AXES.map((axis, idx) => {
          const labelPos = polarToCartesian(cx, cy, maxRadius + 24, idx, AXES.length);
          const isMissing = missingSet.has(axis.code);
          const isWeak = mode === "manager" && weakSet.has(axis.code);
          const isNurseFocus = mode === "nurse" && focusSet.has(axis.code) && !isMissing;
          const isHighlighted = isWeak || isNurseFocus;
          const val = Number(current[axis.code] ?? 0);

          let textAnchor: "start" | "middle" | "end" = "middle";
          if (labelPos.x < cx - 18) textAnchor = "end";
          else if (labelPos.x > cx + 18) textAnchor = "start";

          const dyOffset =
            idx === 0 ? -6 : idx === 3 ? 10 : 0;

          return (
            <g key={`lbl-${axis.code}`}>
              <text
                x={labelPos.x}
                y={labelPos.y + dyOffset}
                textAnchor={textAnchor}
                fontSize="11.5"
                fontWeight="600"
                fill={isMissing ? "#64748b" : isHighlighted ? "#b45309" : "#0f172a"}
                fontFamily="var(--font-be-vietnam-pro), sans-serif"
              >
                {axis.label}
              </text>
              {mode === "manager" ? (
                <text
                  x={labelPos.x}
                  y={labelPos.y + dyOffset + 13}
                  textAnchor={textAnchor}
                  fontSize="10"
                  fontWeight="500"
                  fill={isMissing ? "#94a3b8" : isWeak ? "#d97706" : "#0d9488"}
                  fontFamily="var(--font-plex-mono), monospace"
                >
                  {axis.code}: {val.toFixed(1)}
                  {isMissing ? " • Chưa có" : isWeak ? " • Thúc đẩy" : ""}
                </text>
              ) : (
                <text
                  x={labelPos.x}
                  y={labelPos.y + dyOffset + 12}
                  textAnchor={textAnchor}
                  fontSize="9.5"
                  fontWeight={isNurseFocus ? "600" : "400"}
                  fill={isMissing ? "#94a3b8" : isNurseFocus ? "#d97706" : "#64748b"}
                  fontFamily="var(--font-be-vietnam-pro), sans-serif"
                >
                  {isMissing ? "Chưa đủ dữ liệu" : isNurseFocus ? "Nên bồi đắp" : axis.subLabel}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Chú thích 2 lớp diễn tiến */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-teal-600" />
          Hiện tại
        </span>
        {previous && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 border-b-2 border-dashed border-slate-400" />
            {previousLabel || "Giai đoạn trước"}
          </span>
        )}
        {missingDomains.length > 0 && (
          <span className="inline-flex items-center gap-1.5 text-slate-500">
            <span className="h-2.5 w-2.5 rounded-full border-2 border-dashed border-slate-400 bg-white" />
            Miền chưa có dữ liệu kỳ này
          </span>
        )}
        {mode === "manager" && weakDomains.length > 0 && (
          <span className="inline-flex items-center gap-1.5 text-amber-700">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Miền đang thúc đẩy
          </span>
        )}
        {mode === "nurse" && focusDomains.some((d) => !missingSet.has(d)) && (
          <span className="inline-flex items-center gap-1.5 text-amber-700">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            Điểm nên bồi đắp thêm
          </span>
        )}
      </div>
    </div>
  );
}
