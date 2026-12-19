"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  CheckCircle2,
  Droplets,
  ExternalLink,
  Flower2,
  Leaf,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Sprout,
  ThumbsDown,
  ThumbsUp,
  Users,
} from "lucide-react";
import {
  applyGardenAction,
  computeBranchGrowthStage,
  GARDEN_BRANCH_META,
  GARDEN_DOMAIN_ORDER,
  searchQuickLookupCatalog,
  type CollectiveGardenSummary,
  type GardenActionInput,
  type PersonalGardenState,
  type RelaxLookupItem,
  type RelaxMatchPair,
  type RelaxSwipeCard,
} from "@/lib/relax-garden";
import type { CompetencyDomainCode } from "@/lib/types";

interface GardenApiPayload {
  staff: {
    id: string;
    name: string;
    isExternalOnly: boolean;
  };
  vnDateIso: string;
  vnDateLabel: string;
  readOnlyPreview: boolean;
  isTrialMode: boolean;
  personal: PersonalGardenState;
  collective: CollectiveGardenSummary;
  dailyLookup: RelaxLookupItem;
  dailyLookupClaimed: boolean;
  swipeDeck: RelaxSwipeCard[];
  matchPool: RelaxMatchPair[];
  lookupCatalog: RelaxLookupItem[];
}

interface RelaxGardenPanelProps {
  accessToken?: string;
  previewStaffId?: string;
}

const BRANCH_POSITIONS: Record<
  CompetencyDomainCode,
  { cx: number; cy: number; path: string; labelX: number; labelY: number }
> = {
  C1: { cx: 68, cy: 92, path: "M150 156 Q112 130 68 92", labelX: 68, labelY: 120 },
  C2: { cx: 92, cy: 48, path: "M150 132 Q122 86 92 48", labelX: 92, labelY: 22 },
  C3: { cx: 150, cy: 32, path: "M150 120 Q150 76 150 32", labelX: 150, labelY: 14 },
  P1: { cx: 208, cy: 48, path: "M150 132 Q178 86 208 48", labelX: 208, labelY: 22 },
  P2: { cx: 232, cy: 92, path: "M150 156 Q188 130 232 92", labelX: 232, labelY: 120 },
  P3: { cx: 150, cy: 84, path: "M150 144 Q150 112 150 84", labelX: 150, labelY: 108 },
};

function pickRoundPairsClient(pool: RelaxMatchPair[], roundIndex: number, count = 4): RelaxMatchPair[] {
  if (pool.length <= count) return pool;
  const start = ((roundIndex * 3) % pool.length + pool.length) % pool.length;
  const unique = new Map<string, RelaxMatchPair>();
  for (let i = 0; i < pool.length && unique.size < count; i++) {
    const item = pool[(start + i * 2) % pool.length];
    unique.set(item.id, item);
  }
  return Array.from(unique.values());
}

function shuffleRightOrder(pairs: RelaxMatchPair[], roundIndex: number): RelaxMatchPair[] {
  const arr = [...pairs];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (i * 7 + roundIndex * 3 + 1) % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * [QWEN3] Giao diện Vườn Năng Lực — Góc Giải Lao trên /phat-trien.
 * 2 chế độ theo tâm trạng ("Thư giãn 1 phút" & "Động não 2 phút") + Nhiệm vụ Tra cứu có thưởng nhẹ
 * + Cây Năng Lực 6 Nhánh cá nhân + Vườn Chung Tập Thể ẩn danh.
 */
export function RelaxGardenPanel({ accessToken, previewStaffId }: RelaxGardenPanelProps) {
  const [data, setData] = useState<GardenApiPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [mode, setMode] = useState<"relax" | "brain">("relax");
  const [selectedBranch, setSelectedBranch] = useState<CompetencyDomainCode | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Trạng thái Chế độ 1: Thư giãn 1 phút (Quẹt thẻ)
  const [cardIndex, setCardIndex] = useState(0);
  const [swipeChoice, setSwipeChoice] = useState<boolean | null>(null);

  // Trạng thái Chế độ 2: Động não 2 phút (Ghép cặp)
  const [matchRound, setMatchRound] = useState(0);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPairKey, setWrongPairKey] = useState<string | null>(null);
  const [roundRewarded, setRoundRewarded] = useState(false);

  // Trạng thái Tra cứu nhanh & Nhiệm vụ hằng ngày
  const [dailyExpanded, setDailyExpanded] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeLookupId, setActiveLookupId] = useState<string | null>(null);
  const lookupSectionRef = useRef<HTMLDivElement | null>(null);

  // Hàng đợi gom nhịp đồng bộ lên API (debounce 1.5s chống spam Google Sheets)
  const pendingActionsRef = useRef<GardenActionInput[]>([]);
  const syncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const buildApiUrl = useCallback(() => {
    const params = new URLSearchParams();
    if (accessToken) params.set("t", accessToken);
    if (previewStaffId) params.set("as", previewStaffId);
    const qs = params.toString();
    return qs ? `/api/competency/garden?${qs}` : "/api/competency/garden";
  }, [accessToken, previewStaffId]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  const flushPendingActions = useCallback(async () => {
    if (pendingActionsRef.current.length === 0) return;
    const batch = [...pendingActionsRef.current];
    pendingActionsRef.current = [];
    setSyncing(true);
    try {
      const res = await fetch(buildApiUrl(), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ actions: batch }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          personal?: PersonalGardenState;
          collective?: CollectiveGardenSummary;
        };
        if (json.personal && json.collective) {
          setData((prev) =>
            prev
              ? {
                  ...prev,
                  personal: json.personal!,
                  collective: json.collective!,
                  dailyLookupClaimed: json.personal!.claimedDailyLookupDates.includes(
                    prev.vnDateIso,
                  ),
                }
              : prev,
          );
        }
      }
    } catch {
      // Giữ trải nghiệm xả stress mượt mà, không bật popup lỗi gây căng thẳng
    } finally {
      setSyncing(false);
    }
  }, [buildApiUrl]);

  const enqueueAction = useCallback(
    (action: GardenActionInput) => {
      setData((prev) => {
        if (!prev) return prev;
        const { next, dropsAdded } = applyGardenAction(prev.personal, action);
        const nextCollectiveDrops = prev.collective.totalDrops + dropsAdded;
        const cacheKey = `nurseflow_garden_${prev.staff.id}`;
        try {
          localStorage.setItem(cacheKey, JSON.stringify(next));
        } catch {
          // Bỏ qua nếu trình duyệt chặn localStorage
        }
        return {
          ...prev,
          personal: next,
          dailyLookupClaimed: next.claimedDailyLookupDates.includes(prev.vnDateIso),
          collective: {
            ...prev.collective,
            totalDrops: nextCollectiveDrops,
            activeGardeners:
              prev.personal.totalDrops === 0 && dropsAdded > 0
                ? prev.collective.activeGardeners + 1
                : prev.collective.activeGardeners,
          },
        };
      });

      pendingActionsRef.current.push(action);
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      syncTimerRef.current = setTimeout(() => {
        void flushPendingActions();
      }, 1500);
    },
    [flushPendingActions],
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(buildApiUrl(), { cache: "no-store" });
        const json = (await res.json()) as GardenApiPayload & { error?: string };
        if (!res.ok) {
          throw new Error(json.error || "Không thể tải Góc Giải Lao.");
        }
        if (!cancelled) {
          setData(json);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Lỗi tải Góc Giải Lao.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
      if (syncTimerRef.current) clearTimeout(syncTimerRef.current);
      if (pendingActionsRef.current.length > 0) {
        void flushPendingActions();
      }
    };
  }, [buildApiUrl, flushPendingActions]);

  const filteredSwipeDeck = useMemo(() => {
    if (!data) return [];
    if (!selectedBranch) return data.swipeDeck;
    const onlyBranch = data.swipeDeck.filter((c) => c.domainCode === selectedBranch);
    return onlyBranch.length > 0 ? onlyBranch : data.swipeDeck;
  }, [data, selectedBranch]);

  const currentCard =
    filteredSwipeDeck.length > 0 ? filteredSwipeDeck[cardIndex % filteredSwipeDeck.length] : null;

  const roundPairs = useMemo(() => {
    if (!data) return [];
    return pickRoundPairsClient(data.matchPool, matchRound, 4);
  }, [data, matchRound]);

  const shuffledRightPairs = useMemo(
    () => shuffleRightOrder(roundPairs, matchRound),
    [roundPairs, matchRound],
  );

  const searchResults = useMemo(() => {
    if (!data) return [];
    return searchQuickLookupCatalog(data.lookupCatalog, searchQuery, 6);
  }, [data, searchQuery]);

  function handleSwipeAnswer(choice: boolean) {
    if (!currentCard || swipeChoice !== null) return;
    setSwipeChoice(choice);
    enqueueAction({
      kind: "swipe",
      domainCode: currentCard.domainCode,
      cardId: currentCard.id,
    });
    const branchLabel = GARDEN_BRANCH_META[currentCard.domainCode].shortLabel;
    showToast(`+1 giọt nước tưới nhánh ${branchLabel}`);
  }

  function handleNextSwipeCard() {
    setSwipeChoice(null);
    setCardIndex((prev) => prev + 1);
  }

  function handleJumpToLookup(keyword: string) {
    setSearchQuery(keyword);
    lookupSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function handleSelectRightMatch(rightPair: RelaxMatchPair) {
    if (!selectedLeftId || matchedIds.includes(rightPair.id)) return;
    if (selectedLeftId === rightPair.id) {
      const nextMatched = [...matchedIds, rightPair.id];
      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      setWrongPairKey(null);
      if (nextMatched.length === roundPairs.length && !roundRewarded) {
        setRoundRewarded(true);
        const domains = roundPairs.map((p) => p.domainCode);
        enqueueAction({ kind: "match", domainCodes: domains });
        showToast("+2 giọt nước cho Cây Năng Lực & Vườn Chung!");
      }
    } else {
      const key = `${selectedLeftId}|${rightPair.id}`;
      setWrongPairKey(key);
      setTimeout(() => {
        setWrongPairKey((prev) => (prev === key ? null : prev));
      }, 650);
    }
  }

  function handleNewMatchRound() {
    setMatchRound((prev) => prev + 1);
    setSelectedLeftId(null);
    setMatchedIds([]);
    setWrongPairKey(null);
    setRoundRewarded(false);
  }

  function handleOpenDailyLookup() {
    if (!data) return;
    setDailyExpanded(true);
    if (!data.dailyLookupClaimed) {
      enqueueAction({
        kind: "daily_lookup",
        domainCode: data.dailyLookup.domainCode,
        lookupId: data.dailyLookup.id,
        vnDateIso: data.vnDateIso,
      });
      showToast("+2 giọt nước từ nhiệm vụ Tra cứu hôm nay!");
    }
  }

  if (loading) {
    return (
      <div className="glass-card rounded-3xl p-8 text-center">
        <Loader2 className="mx-auto h-7 w-7 animate-spin text-teal-600" />
        <p className="mt-3 text-sm text-slate-600">Đang mở Góc Giải Lao & Vườn Năng Lực...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="glass-card rounded-3xl p-6 text-center space-y-3">
        <p className="text-sm font-medium text-rose-600">{error || "Không có dữ liệu."}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
        >
          Tải lại
        </button>
      </div>
    );
  }

  const { personal, collective, dailyLookup, dailyLookupClaimed } = data;

  return (
    <div className="space-y-4">
      {/* Thông báo giọt nước nổi nhẹ nhàng */}
      {toast && (
        <div
          role="status"
          className="sticky top-16 z-20 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full border border-teal-200 bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-lg"
        >
          <Droplets className="h-3.5 w-3.5 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* 1. CÂY NĂNG LỰC 6 NHÁNH & VƯỜN CHUNG TẬP THỂ */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700 border border-teal-100">
              <Sprout className="h-3.5 w-3.5" />
              Góc Giải Lao 1–2 phút • Không áp lực
            </span>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              Vườn Năng Lực của {data.staff.name}
            </h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Chơi nhẹ lúc nghỉ giải lao để tưới 6 nhánh cây và tập phản xạ tra cứu nhanh. Hoàn toàn
              tách biệt với bài khảo sát cuối tuần.
            </p>
          </div>
          <div className="flex items-center gap-1.5 rounded-2xl border border-teal-100 bg-teal-50/80 px-3 py-1.5 text-xs font-semibold text-teal-800">
            <Droplets className="h-4 w-4 text-teal-600" />
            <span>{personal.totalDrops} giọt đã tưới</span>
            {syncing && <Loader2 className="h-3 w-3 animate-spin text-teal-500 ml-1" />}
          </div>
        </div>

        {(data.readOnlyPreview || data.isTrialMode) && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2 text-[11px] text-amber-900">
            {data.readOnlyPreview
              ? "Đang xem ở chế độ Góc nhìn Người tham gia — bạn có thể bấm thử thoải mái, hệ thống không ghi đè dữ liệu thật."
              : "Chế độ trải nghiệm tự do — tiến độ chỉ lưu tạm trên máy của bạn."}
          </div>
        )}

        {/* Minh họa SVG Cây Năng Lực 6 Nhánh */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-6 rounded-2xl bg-gradient-to-b from-teal-50/80 via-emerald-50/40 to-white border border-teal-100/80 p-3">
            <svg
              viewBox="0 0 300 185"
              className="w-full max-w-[320px] mx-auto h-auto select-none"
              aria-label="Cây Năng Lực 6 Nhánh"
            >
              {/* Mặt đất */}
              <ellipse cx="150" cy="172" rx="88" ry="9" fill="#ccfbf1" />
              {/* Thân cây */}
              <path
                d="M150 170 L150 120"
                stroke="#0f766e"
                strokeWidth="7"
                strokeLinecap="round"
              />
              {/* 6 nhánh tương ứng 6 miền */}
              {GARDEN_DOMAIN_ORDER.map((code) => {
                const pos = BRANCH_POSITIONS[code];
                const meta = GARDEN_BRANCH_META[code];
                const drops = personal.dropsByDomain[code] || 0;
                const stage = computeBranchGrowthStage(drops);
                const isSelected = selectedBranch === code;
                const radius = 10 + stage.level * 3;
                return (
                  <g
                    key={code}
                    className="cursor-pointer transition-opacity"
                    onClick={() => setSelectedBranch((prev) => (prev === code ? null : code))}
                  >
                    <path
                      d={pos.path}
                      fill="none"
                      stroke={stage.level > 0 ? meta.colorHex : "#94a3b8"}
                      strokeWidth={isSelected ? 4 : 3}
                      strokeLinecap="round"
                      opacity={stage.level > 0 ? 0.9 : 0.45}
                    />
                    <circle
                      cx={pos.cx}
                      cy={pos.cy}
                      r={radius}
                      fill={stage.level === 0 ? "#e2e8f0" : meta.colorHex}
                      opacity={stage.level === 0 ? 0.85 : 0.22 + stage.level * 0.18}
                      stroke={isSelected ? "#0f766e" : meta.colorHex}
                      strokeWidth={isSelected ? 2.5 : 1.2}
                    />
                    {stage.level >= 4 && (
                      <circle cx={pos.cx + 7} cy={pos.cy - 7} r="4.5" fill="#f59e0b" />
                    )}
                    <text
                      x={pos.cx}
                      y={pos.cy + 3.5}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill={stage.level >= 2 ? "#ffffff" : "#0f172a"}
                    >
                      {drops > 0 ? `${drops}` : "•"}
                    </text>
                  </g>
                );
              })}
            </svg>
            <p className="text-center text-[11px] text-slate-500 mt-1">
              Chạm từng nhánh để lọc thẻ tưới riêng nhánh đó (bấm lại để xem tất cả)
            </p>
          </div>

          {/* 6 thẻ nhánh gọn + Vườn Chung Tập Thể */}
          <div className="md:col-span-6 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {GARDEN_DOMAIN_ORDER.map((code) => {
                const meta = GARDEN_BRANCH_META[code];
                const drops = personal.dropsByDomain[code] || 0;
                const stage = computeBranchGrowthStage(drops);
                const active = selectedBranch === code;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setSelectedBranch((prev) => (prev === code ? null : code))}
                    className={`rounded-2xl border px-3 py-2 text-left transition ${
                      active
                        ? "border-teal-500 bg-teal-50 shadow-sm"
                        : "border-slate-200/80 bg-white hover:border-teal-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-slate-800 truncate">
                        {meta.shortLabel}
                      </span>
                      {stage.level >= 4 ? (
                        <Flower2 className="h-3.5 w-3.5 shrink-0 text-amber-500" />
                      ) : (
                        <Leaf className="h-3.5 w-3.5 shrink-0 text-teal-600" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {stage.label} • {drops} giọt
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Vườn Chung Tập Thể (Ẩn danh 100%) */}
            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <Users className="h-4 w-4 text-emerald-600" />
                  <span>Vườn Chung Tập Thể: {collective.stage.title}</span>
                </div>
                <span className="text-[11px] font-semibold text-emerald-700">
                  {collective.totalDrops}/{collective.stage.nextMilestone} giọt
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/90 overflow-hidden border border-emerald-200/70">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-500"
                  style={{ width: `${collective.stage.progressPercent}%` }}
                />
              </div>
              <p className="text-[11px] text-emerald-800/90 leading-relaxed">
                {collective.stage.description}{" "}
                {collective.activeGardeners > 0
                  ? `(${collective.activeGardeners} đồng nghiệp đã cùng góp giọt nước ẩn danh).`
                  : ""}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. KHU VỰC CHƠI 2 CHẾ ĐỘ THEO TÂM TRẠNG */}
      <section className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-2xl bg-slate-100 p-1 gap-1">
            <button
              type="button"
              onClick={() => setMode("relax")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                mode === "relax"
                  ? "bg-teal-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Thư giãn 1 phút
            </button>
            <button
              type="button"
              onClick={() => setMode("brain")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                mode === "brain"
                  ? "bg-teal-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Leaf className="h-3.5 w-3.5" />
              Động não 2 phút
            </button>
          </div>
          {selectedBranch && mode === "relax" && (
            <button
              type="button"
              onClick={() => setSelectedBranch(null)}
              className="text-[11px] font-semibold text-teal-700 hover:underline"
            >
              Đang lọc nhánh: {GARDEN_BRANCH_META[selectedBranch].shortLabel} ×
            </button>
          )}
        </div>

        {/* CHẾ ĐỘ 1: THƯ GIÃN 1 PHÚT (QUẸT THẺ NHANH) */}
        {mode === "relax" && currentCard && (
          <div className="space-y-4">
            <div className="rounded-3xl border border-teal-100 bg-gradient-to-br from-white via-teal-50/30 to-slate-50/70 p-5 space-y-3 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-100/80 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                  Nhánh: {GARDEN_BRANCH_META[currentCard.domainCode].warmLabel}
                </span>
                <span className="text-[11px] text-slate-400">
                  Thẻ {(cardIndex % filteredSwipeDeck.length) + 1}/{filteredSwipeDeck.length}
                </span>
              </div>

              <p className="text-sm sm:text-base font-medium text-slate-900 leading-relaxed">
                {currentCard.statement}
              </p>

              {swipeChoice === null ? (
                <div className="grid grid-cols-2 gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => handleSwipeAnswer(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs sm:text-sm font-semibold text-slate-700 hover:border-amber-300 hover:bg-amber-50/70 active:scale-[0.99] transition"
                  >
                    <ThumbsDown className="h-4 w-4 text-amber-600" />
                    Cần cân nhắc
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwipeAnswer(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-2xl bg-teal-600 px-4 py-3 text-xs sm:text-sm font-semibold text-white shadow-sm hover:bg-teal-700 active:scale-[0.99] transition"
                  >
                    <ThumbsUp className="h-4 w-4" />
                    Nên làm
                  </button>
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <div
                    className={`rounded-2xl border p-3.5 text-xs sm:text-sm leading-relaxed ${
                      swipeChoice === currentCard.isRecommendedPractice
                        ? "border-emerald-200 bg-emerald-50/90 text-emerald-950"
                        : "border-teal-200 bg-teal-50/80 text-slate-800"
                    }`}
                  >
                    <p className="font-bold mb-1">
                      {swipeChoice === currentCard.isRecommendedPractice
                        ? "Rất chuẩn thực hành!"
                        : "Góc nhìn đáng lưu ý thêm:"}
                    </p>
                    <p>{currentCard.gentleExplain}</p>
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Căn cứ: {currentCard.sourceRef}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleJumpToLookup(currentCard.lookupKeyword)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50 transition"
                    >
                      <Search className="h-3.5 w-3.5" />
                      Tra cứu nhanh &ldquo;{currentCard.lookupKeyword}&rdquo;
                    </button>
                    <button
                      type="button"
                      onClick={handleNextSwipeCard}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition"
                    >
                      Thẻ tiếp theo
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CHẾ ĐỘ 2: ĐỘNG NÃO 2 PHÚT (GHÉP 4 CẶP THUẬT NGỮ / QUY CHUẨN) */}
        {mode === "brain" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs text-slate-600">
                Chạm 1 ô bên trái rồi chạm nghĩa tương ứng bên phải để ghép đủ 4 cặp (+2 giọt nước).
              </p>
              <button
                type="button"
                onClick={handleNewMatchRound}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Đổi ván
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Cột trái */}
              <div className="space-y-2">
                {roundPairs.map((pair) => {
                  const isMatched = matchedIds.includes(pair.id);
                  const isSelected = selectedLeftId === pair.id;
                  return (
                    <button
                      key={pair.id}
                      type="button"
                      disabled={isMatched}
                      onClick={() => setSelectedLeftId(pair.id)}
                      className={`w-full rounded-2xl border px-3.5 py-3 text-left text-xs sm:text-sm font-bold transition ${
                        isMatched
                          ? "border-emerald-200 bg-emerald-50/80 text-emerald-700 line-through opacity-75"
                          : isSelected
                            ? "border-teal-600 bg-teal-600 text-white shadow-sm"
                            : "border-slate-200 bg-white text-slate-800 hover:border-teal-400"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span>{pair.left}</span>
                        {isMatched && <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Cột phải */}
              <div className="space-y-2">
                {shuffledRightPairs.map((pair) => {
                  const isMatched = matchedIds.includes(pair.id);
                  const isWrong = wrongPairKey?.endsWith(`|${pair.id}`);
                  return (
                    <button
                      key={`r-${pair.id}`}
                      type="button"
                      disabled={isMatched || !selectedLeftId}
                      onClick={() => handleSelectRightMatch(pair)}
                      className={`w-full rounded-2xl border px-3.5 py-2.5 text-left text-xs leading-snug transition ${
                        isMatched
                          ? "border-emerald-200 bg-emerald-50/80 text-emerald-700 opacity-75"
                          : isWrong
                            ? "border-amber-400 bg-amber-50 text-amber-900"
                            : selectedLeftId
                              ? "border-teal-200 bg-white text-slate-700 hover:border-teal-500 hover:bg-teal-50/40"
                              : "border-slate-200/80 bg-slate-50/70 text-slate-500"
                      }`}
                    >
                      {pair.right}
                    </button>
                  );
                })}
              </div>
            </div>

            {roundRewarded && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/90 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs sm:text-sm text-emerald-900 font-semibold">
                  Hoàn tất 4/4 cặp! Cây Năng Lực vừa nhận thêm +2 giọt nước.
                </div>
                <button
                  type="button"
                  onClick={handleNewMatchRound}
                  className="rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  Chơi ván mới
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* 3. NHIỆM VỤ TRA CỨU CÓ THƯỞNG NHẸ & Ô TRA CỨU NHANH */}
      <section ref={lookupSectionRef} className="glass-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              Tra cứu nhanh & Nhiệm vụ hôm nay ({data.vnDateLabel})
            </h3>
          </div>
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              dailyLookupClaimed
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-amber-50 text-amber-800 border border-amber-200"
            }`}
          >
            {dailyLookupClaimed ? "Đã nhận +2 giọt hôm nay" : "Mở xem nhanh để nhận +2 giọt"}
          </span>
        </div>

        {/* Thẻ gợi ý Tra cứu hôm nay */}
        <div className="rounded-2xl border border-teal-200/80 bg-teal-50/50 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                Mẹo tra cứu hôm nay
              </p>
              <p className="text-sm font-bold text-slate-900 mt-0.5">{dailyLookup.title}</p>
            </div>
            {!dailyExpanded && (
              <button
                type="button"
                onClick={handleOpenDailyLookup}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition"
              >
                <Droplets className="h-3.5 w-3.5" />
                {dailyLookupClaimed ? "Xem lại" : "Mở xem (+2 giọt)"}
              </button>
            )}
          </div>
          {dailyExpanded && (
            <div className="rounded-xl bg-white/90 border border-teal-100 p-3 text-xs sm:text-sm text-slate-700 space-y-1">
              <p className="text-[11px] font-semibold text-teal-700">{dailyLookup.subtitle}</p>
              <p className="leading-relaxed">{dailyLookup.summary}</p>
            </div>
          )}
        </div>

        {/* Ô tra cứu nhanh từ khóa */}
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Gõ từ khóa tra cứu nhanh: phản vệ, SBAR, TT46, AIDET, chất thải..."
              className="w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {searchResults.map((item) => {
              const isOpen = activeLookupId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200/80 bg-white p-3.5 space-y-1.5 hover:border-teal-300 transition"
                >
                  <button
                    type="button"
                    onClick={() => setActiveLookupId(isOpen ? null : item.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                        {item.title}
                      </p>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {item.kind === "acronym"
                          ? "Thuật ngữ"
                          : item.kind === "regulation"
                            ? "Quy chuẩn"
                            : "Tập san"}
                      </span>
                    </div>
                    <p className="text-[11px] text-teal-700 mt-0.5">{item.subtitle}</p>
                  </button>
                  <p className={`text-xs text-slate-600 leading-relaxed ${isOpen ? "" : "line-clamp-2"}`}>
                    {item.summary}
                  </p>
                  {item.href && (
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:underline pt-0.5"
                    >
                      Đọc bài đầy đủ trên Tập san
                      <ExternalLink className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              );
            })}
            {searchResults.length === 0 && (
              <p className="col-span-full text-center text-xs text-slate-500 py-3">
                Chưa tìm thấy mục khớp với &ldquo;{searchQuery}&rdquo;. Thử từ khóa ngắn hơn như
                &ldquo;SBAR&rdquo;, &ldquo;IPSG&rdquo;, &ldquo;TT 51&rdquo; hoặc &ldquo;phản vệ&rdquo;.
              </p>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
