"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { tokenizeTextWithAcronyms, type AcronymEntry } from "@/lib/acronym-glossary";

interface AcronymTooltipItemProps {
  entry: AcronymEntry;
  inverted?: boolean;
}

/**
 * Hiển thị một từ viết tắt nước ngoài có tooltip giải thích tiếng Việt.
 * - Desktop: hiện khi hover / focus.
 * - Mobile: chạm nhẹ (tap) để bật/tắt, chạm ra ngoài để đóng.
 * - Dùng <span role="button"> + stopPropagation() để an toàn khi nằm trong <button> phương án khảo sát.
 */
function AcronymTooltipItem({ entry, inverted = false }: AcronymTooltipItemProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; placeBelow: boolean } | null>(null);
  const triggerRef = useRef<HTMLSpanElement | null>(null);
  const tooltipId = useId();

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const tooltipWidth = 264;
    const margin = 12;
    const centerX = rect.left + rect.width / 2;
    const clampedLeft = Math.max(
      margin + tooltipWidth / 2,
      Math.min(window.innerWidth - margin - tooltipWidth / 2, centerX),
    );
    const placeBelow = rect.top < 110;
    setCoords({
      top: placeBelow ? rect.bottom + 8 : rect.top - 8,
      left: clampedLeft,
      placeBelow,
    });
  };

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (triggerRef.current && !triggerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleScrollOrResize = () => updatePosition();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside, { passive: true });
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const handleToggle = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    e.preventDefault();
    setOpen((prev) => !prev);
  };

  return (
    <span className="relative inline-block">
      <span
        ref={triggerRef}
        role="button"
        tabIndex={0}
        aria-describedby={open ? tooltipId : undefined}
        aria-expanded={open}
        title={`${entry.fullEn} — ${entry.meaningVi}`}
        onMouseEnter={() => {
          updatePosition();
          setOpen(true);
        }}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => {
          updatePosition();
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onClick={handleToggle}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            handleToggle(e);
          }
        }}
        className={`underline decoration-dotted underline-offset-2 cursor-help font-semibold rounded-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 ${
          inverted
            ? "decoration-white/80 text-white hover:bg-white/15 px-0.5"
            : "decoration-teal-500/80 text-teal-800 dark:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/60 px-0.5"
        }`}
      >
        {entry.term}
      </span>

      {open && coords && (
        <span
          id={tooltipId}
          role="tooltip"
          onClick={(e) => e.stopPropagation()}
          style={{
            position: "fixed",
            top: coords.top,
            left: coords.left,
            transform: coords.placeBelow ? "translate(-50%, 0)" : "translate(-50%, -100%)",
            width: 264,
            zIndex: 9999,
          }}
          className="pointer-events-auto rounded-xl border border-teal-200 dark:border-teal-800 bg-slate-900/95 text-white px-3 py-2.5 text-left shadow-xl shadow-slate-900/25 backdrop-blur-sm"
        >
          <span className="block text-[11px] font-bold text-teal-300 leading-snug">
            {entry.term} — {entry.fullEn}
          </span>
          <span className="mt-1 block text-[11.5px] font-normal leading-relaxed text-slate-100">
            {entry.meaningVi}
          </span>
        </span>
      )}
    </span>
  );
}

interface AcronymTextProps {
  text?: string | null;
  /** Đặt true khi hiển thị trên nền đậm (VD: nút đáp án đang được chọn màu teal-600) */
  inverted?: boolean;
}

/**
 * Tự động nhận diện các từ viết tắt nước ngoài trong đoạn văn và gắn Tooltip giải thích tiếng Việt.
 */
export function AcronymText({ text, inverted = false }: AcronymTextProps) {
  if (!text) return null;
  const tokens = tokenizeTextWithAcronyms(text);
  if (tokens.length === 0) return null;
  if (tokens.length === 1 && tokens[0].type === "text") {
    return <>{text}</>;
  }

  return (
    <>
      {tokens.map((token, idx) =>
        token.type === "acronym" ? (
          <AcronymTooltipItem key={`${token.value}-${idx}`} entry={token.entry} inverted={inverted} />
        ) : (
          <React.Fragment key={idx}>{token.value}</React.Fragment>
        ),
      )}
    </>
  );
}
