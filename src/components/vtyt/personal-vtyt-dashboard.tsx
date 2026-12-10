"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Filter,
  Package,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import type {
  VtytMonthlyItem,
  VtytRoomMonthlyReport,
} from "@/lib/vtyt-assignments";
import { formatMonthKeyVn } from "@/lib/vtyt-assignments";

interface ManagerOption {
  staffId: string;
  staffShortName: string;
  staffFullName: string;
  staffEmail: string;
  roomNames: string[];
}

export interface VtytMonthlyApiResponse {
  ok: boolean;
  monthKey: string;
  monthLabel: string;
  availableMonths: string[];
  syncedAtVn: string;
  canViewAll: boolean;
  selectedStaffId: string;
  currentStaff: {
    id: string;
    name: string;
    email: string;
    role: string;
  } | null;
  managers: ManagerOption[];
  totals: {
    totalItems: number;
    itemsUsedInMonth: number;
    totalUsageEntries: number;
    expiredCount: number;
    nearExpiryCount: number;
    lowStockCount: number;
  };
  rooms: VtytRoomMonthlyReport[];
}

type FilterMode = "all" | "alerts" | "used" | "expiry" | "low_stock";

function formatQty(n: number): string {
  if (!Number.isFinite(n)) return "0";
  if (Math.abs(n - Math.round(n)) < 0.001) return String(Math.round(n));
  return Number(n.toFixed(2)).toString();
}

export function PersonalVtytDashboard({
  initialData,
}: {
  initialData: VtytMonthlyApiResponse;
}) {
  const [data, setData] = useState<VtytMonthlyApiResponse>(initialData);
  const [monthKey, setMonthKey] = useState(initialData.monthKey);
  const [staffId, setStaffId] = useState(initialData.selectedStaffId || "all");
  const [selectedRoomCode, setSelectedRoomCode] = useState<string>("all");
  const [filterMode, setFilterMode] = useState<FilterMode>("all");
  const [searchText, setSearchText] = useState("");
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchMonthly = useCallback(
    async (nextMonth: string, nextStaffId: string) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams({ month: nextMonth });
        if (nextStaffId && nextStaffId !== "all") {
          params.set("staffId", nextStaffId);
        }
        const res = await fetch(`/api/vtyt/monthly?${params.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as VtytMonthlyApiResponse & {
          error?: string;
        };
        if (!res.ok || !json.ok) {
          throw new Error(json.error || "Không thể tải dữ liệu VTYT");
        }
        setData(json);
        setSelectedRoomCode("all");
        setExpandedKey(null);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : "Đã xảy ra lỗi khi tải dữ liệu",
        );
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    setData(initialData);
  }, [initialData]);

  const visibleRooms = useMemo(() => {
    if (selectedRoomCode === "all") return data.rooms;
    return data.rooms.filter((r) => r.roomCode === selectedRoomCode);
  }, [data.rooms, selectedRoomCode]);

  const filteredRooms = useMemo(() => {
    const kw = searchText.trim().toLowerCase();
    return visibleRooms.map((room) => {
      const items = room.items.filter((item) => {
        if (kw) {
          const hitName = item.name.toLowerCase().includes(kw);
          const hitCode = item.code.toLowerCase().includes(kw);
          const hitMayte = item.details.some(
            (d) =>
              d.mayte.toLowerCase().includes(kw) ||
              (d.enteredBy || "").toLowerCase().includes(kw),
          );
          if (!hitName && !hitCode && !hitMayte) return false;
        }
        if (filterMode === "alerts") return item.alerts.length > 0;
        if (filterMode === "used") return item.daNhapThang > 0;
        if (filterMode === "expiry") {
          return item.alerts.some(
            (a) => a.type === "expired" || a.type === "near_expiry",
          );
        }
        if (filterMode === "low_stock") {
          return item.alerts.some((a) => a.type === "low_stock");
        }
        return true;
      });
      return { ...room, items };
    });
  }, [visibleRooms, searchText, filterMode]);

  const totalAlerts =
    data.totals.expiredCount +
    data.totals.nearExpiryCount +
    data.totals.lowStockCount;

  const toggleItem = (roomCode: string, duocId: number) => {
    const key = `${roomCode}:${duocId}`;
    setExpandedKey((prev) => (prev === key ? null : key));
  };

  return (
    <div className="space-y-4">
      {/* Thanh điều khiển Tháng + Quản trị chọn điều dưỡng */}
      <div className="glass-card rounded-3xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-teal-600 text-white">
                <Package className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Theo dõi VTYT Tiêu hao — Tháng {data.monthLabel}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {data.syncedAtVn
                    ? `Đồng bộ HIS gần nhất: ${data.syncedAtVn}`
                    : "Chưa có dữ liệu đồng bộ HIS cho tháng này"}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Chọn tháng mm/yyyy */}
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700">
              <Calendar className="h-3.5 w-3.5 text-teal-600" />
              <select
                aria-label="Chọn tháng theo dõi"
                value={monthKey}
                onChange={(e) => {
                  const next = e.target.value;
                  setMonthKey(next);
                  void fetchMonthly(next, staffId);
                }}
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                {data.availableMonths.map((mk) => (
                  <option key={mk} value={mk}>
                    Tháng {formatMonthKeyVn(mk)}
                  </option>
                ))}
              </select>
            </label>

            {/* Quản trị / KHNV lọc theo điều dưỡng */}
            {data.canViewAll && data.managers.length > 0 && (
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/70 px-2.5 py-1.5 text-xs font-semibold text-teal-800">
                <UserCheck className="h-3.5 w-3.5 text-teal-700" />
                <select
                  aria-label="Chọn điều dưỡng phụ trách"
                  value={staffId}
                  onChange={(e) => {
                    const nextStaff = e.target.value;
                    setStaffId(nextStaff);
                    void fetchMonthly(monthKey, nextStaff);
                  }}
                  className="bg-transparent focus:outline-none cursor-pointer max-w-[190px]"
                >
                  <option value="all">
                    Tất cả ({data.managers.length} ĐD • {data.rooms.length} phòng có VTYT)
                  </option>
                  {data.managers.map((m) => (
                    <option key={m.staffId} value={m.staffId}>
                      {m.staffShortName} ({m.roomNames.join(", ")})
                    </option>
                  ))}
                </select>
              </label>
            )}

            <button
              type="button"
              onClick={() => void fetchMonthly(monthKey, staffId)}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Làm mới</span>
            </button>
          </div>
        </div>

        {/* 4 thẻ KPI tổng quan + chạm để lọc Cảnh báo sớm */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <button
            type="button"
            onClick={() => setFilterMode("all")}
            className={`rounded-2xl p-3 text-left border transition ${
              filterMode === "all"
                ? "bg-teal-50/90 border-teal-400 ring-1 ring-teal-300"
                : "bg-white/90 border-slate-200/80 hover:border-teal-300"
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500">
              Tổng mặt hàng theo dõi
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-slate-900">
              {data.totals.totalItems}
            </p>
            <p className="text-[10px] text-slate-500">
              {data.rooms.length} phòng phụ trách
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilterMode("used")}
            className={`rounded-2xl p-3 text-left border transition ${
              filterMode === "used"
                ? "bg-teal-50/90 border-teal-400 ring-1 ring-teal-300"
                : "bg-white/90 border-slate-200/80 hover:border-teal-300"
            }`}
          >
            <p className="text-[11px] font-medium text-slate-500">
              Đã nhập trong tháng
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-teal-700">
              {data.totals.itemsUsedInMonth}
              <span className="ml-1 text-[11px] font-sans font-normal text-slate-500">
                loại
              </span>
            </p>
            <p className="text-[10px] text-slate-500">
              {data.totals.totalUsageEntries} lượt nhập HIS
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilterMode("expiry")}
            className={`rounded-2xl p-3 text-left border transition ${
              filterMode === "expiry"
                ? "bg-rose-50 border-rose-400 ring-1 ring-rose-300"
                : data.totals.expiredCount + data.totals.nearExpiryCount > 0
                  ? "bg-rose-50/60 border-rose-200 hover:border-rose-400"
                  : "bg-white/90 border-slate-200/80"
            }`}
          >
            <p className="text-[11px] font-medium text-rose-700 flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Quá hạn / Cận hạn (≤60n)
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-rose-700">
              {data.totals.expiredCount + data.totals.nearExpiryCount}
            </p>
            <p className="text-[10px] text-rose-600/90">
              {data.totals.expiredCount > 0
                ? `${data.totals.expiredCount} quá hạn • ${data.totals.nearExpiryCount} cận hạn`
                : "Chạm để lọc xử lý FIFO"}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setFilterMode("low_stock")}
            className={`rounded-2xl p-3 text-left border transition ${
              filterMode === "low_stock"
                ? "bg-amber-50 border-amber-400 ring-1 ring-amber-300"
                : data.totals.lowStockCount > 0
                  ? "bg-amber-50/60 border-amber-200 hover:border-amber-400"
                  : "bg-white/90 border-slate-200/80"
            }`}
          >
            <p className="text-[11px] font-medium text-amber-800 flex items-center gap-1">
              <AlertTriangle className="h-3 w-3" />
              Sắp hết / Dưới Min
            </p>
            <p className="mt-1 font-mono text-lg font-bold text-amber-700">
              {data.totals.lowStockCount}
            </p>
            <p className="text-[10px] text-amber-700/90">
              Tồn ≤ 25% hoặc &lt; 5 ngày dùng
            </p>
          </button>
        </div>

        {/* Bộ lọc phòng + tìm kiếm tên VTYT / Mã Y tế */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          {data.rooms.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => setSelectedRoomCode("all")}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  selectedRoomCode === "all"
                    ? "bg-teal-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                Tất cả phòng ({data.rooms.length})
              </button>
              {data.rooms.map((r) => {
                const roomAlerts =
                  r.summary.expiredCount +
                  r.summary.nearExpiryCount +
                  r.summary.lowStockCount;
                return (
                  <button
                    key={r.roomCode}
                    type="button"
                    onClick={() => setSelectedRoomCode(r.roomCode)}
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition inline-flex items-center gap-1 ${
                      selectedRoomCode === r.roomCode
                        ? "bg-teal-600 text-white"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    <span>{r.roomName}</span>
                    {roomAlerts > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] font-mono ${
                          selectedRoomCode === r.roomCode
                            ? "bg-white/25 text-white"
                            : "bg-rose-100 text-rose-700"
                        }`}
                      >
                        {roomAlerts}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="relative sm:ml-auto sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Tìm VTYT, Mã Y tế, người nhập..."
              className="w-full rounded-xl border border-slate-200 bg-white pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-400 focus:outline-none"
            />
          </div>
        </div>

        {/* Thanh lọc nhanh trạng thái */}
        {totalAlerts > 0 && filterMode !== "all" && (
          <div className="flex items-center justify-between rounded-xl bg-slate-100/80 px-3 py-1.5 text-xs text-slate-700">
            <span className="inline-flex items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-teal-600" />
              Đang lọc:{" "}
              <strong>
                {filterMode === "alerts"
                  ? "Tất cả cảnh báo sớm"
                  : filterMode === "expiry"
                    ? "Quá hạn / Cận hạn (≤ 60 ngày)"
                    : filterMode === "low_stock"
                      ? "Sắp hết / Dưới Min"
                      : "Đã nhập trong tháng"}
              </strong>
            </span>
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className="font-semibold text-teal-700 hover:underline"
            >
              Xem tất cả
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Danh sách từng phòng phụ trách */}
      {filteredRooms.length === 0 ? (
        <div className="glass-card rounded-3xl p-8 text-center text-sm text-slate-500">
          Chưa có phòng nào được phân công cho tài khoản này.
        </div>
      ) : (
        filteredRooms.map((room) => (
          <section
            key={room.roomCode}
            className="glass-card rounded-3xl overflow-hidden border border-slate-200/80"
          >
            {/* Header phòng */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-teal-50/90 to-white px-4 py-3 border-b border-teal-100/80">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900">
                    {room.roomName}
                  </h3>
                  <span className="rounded-full bg-teal-100/90 px-2.5 py-0.5 text-[11px] font-semibold text-teal-800">
                    Phụ trách: {room.staffShortName}
                  </span>
                  {room.suspended && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
                      Tạm ngưng hoạt động — theo dõi hạn dùng
                    </span>
                  )}
                </div>
                {room.note && (
                  <p className="mt-0.5 text-[11px] text-slate-500">{room.note}</p>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] font-mono text-slate-600">
                <span>{room.items.length} mặt hàng</span>
                <span>•</span>
                <span className="text-teal-700 font-semibold">
                  {room.summary.totalUsageEntries} lượt nhập
                </span>
              </div>
            </div>

            {/* Danh sách mặt hàng VTYT trong phòng */}
            {room.items.length === 0 ? (
              <div className="px-4 py-6 text-center text-xs text-slate-500">
                {searchText || filterMode !== "all"
                  ? "Không có mặt hàng VTYT nào khớp điều kiện lọc."
                  : "Chưa phát sinh tồn tủ trực hoặc lượt nhập VTYT trên HIS trong tháng này."}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {room.items.map((item) => {
                  const itemKey = `${room.roomCode}:${item.duocId}`;
                  const isOpen = expandedKey === itemKey;
                  return (
                    <VtytItemAccordionRow
                      key={itemKey}
                      item={item}
                      isOpen={isOpen}
                      onToggle={() => toggleItem(room.roomCode, item.duocId)}
                    />
                  );
                })}
              </div>
            )}
          </section>
        ))
      )}
    </div>
  );
}

function VtytItemAccordionRow({
  item,
  isOpen,
  onToggle,
}: {
  item: VtytMonthlyItem;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const hasCritical = item.alerts.some((a) => a.severity === "critical");
  const hasWarning = !hasCritical && item.alerts.length > 0;

  return (
    <div
      className={`transition-colors ${
        hasCritical
          ? "bg-rose-50/35"
          : hasWarning
            ? "bg-amber-50/30"
            : "bg-white/70"
      }`}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={isOpen}
        className="w-full px-4 py-3 text-left hover:bg-teal-50/40 transition flex flex-col gap-2"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug break-words">
              {item.name}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {item.unit && (
                <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  ĐVT: {item.unit}
                </span>
              )}
              {item.alerts.map((al, idx) => (
                <span
                  key={`${al.type}-${idx}`}
                  title={al.detail}
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    al.severity === "critical"
                      ? "bg-rose-100 text-rose-700"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  <ShieldAlert className="h-3 w-3" />
                  {al.label}
                </span>
              ))}
            </div>
          </div>

          <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            {isOpen ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </span>
        </div>

        {/* 3 chỉ số kho chuẩn: Tồn đầu kỳ | Đã nhập tháng | Tồn còn lại */}
        <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-50/90 border border-slate-200/70 px-3 py-2">
          <div>
            <p className="text-[10px] text-slate-500">Tồn đầu kỳ</p>
            <p className="font-mono text-xs sm:text-sm font-bold text-slate-800">
              {formatQty(item.tonDauKy)}
              {item.nhapBuThang > 0 && (
                <span className="ml-1 text-[10px] font-semibold text-emerald-700">
                  +{formatQty(item.nhapBuThang)}
                </span>
              )}
            </p>
          </div>

          <div>
            <p className="text-[10px] text-slate-500">Đã nhập tháng</p>
            <p className="font-mono text-xs sm:text-sm font-bold text-teal-700">
              {formatQty(item.daNhapThang)}
              <span className="ml-1 text-[10px] font-sans font-normal text-slate-500">
                ({item.usageCount} lượt)
              </span>
            </p>
          </div>

          <div>
            <p className="text-[10px] text-slate-500">Tồn còn lại</p>
            <p
              className={`font-mono text-xs sm:text-sm font-bold ${
                item.alerts.some((a) => a.type === "low_stock")
                  ? "text-rose-700"
                  : "text-slate-900"
              }`}
            >
              {formatQty(item.tonCon)}
            </p>
          </div>
        </div>
      </button>

      {/* Chi tiết khi ấn vào mặt hàng: Ngày nhập | Mã Y tế | Số lượng + Thông tin Lô/Hạn dùng */}
      {isOpen && (
        <div className="border-t border-slate-200/70 bg-slate-50/80 px-4 py-3 space-y-3">
          {/* Cảnh báo chi tiết nếu có */}
          {item.alerts.length > 0 && (
            <div className="space-y-1">
              {item.alerts.map((al, idx) => (
                <div
                  key={`detail-al-${idx}`}
                  className={`rounded-xl px-3 py-2 text-xs font-medium ${
                    al.severity === "critical"
                      ? "bg-rose-100/80 text-rose-800"
                      : "bg-amber-100/80 text-amber-900"
                  }`}
                >
                  <strong>{al.label}:</strong> {al.detail}
                </div>
              ))}
            </div>
          )}

          {/* Bảng chi tiết từng lượt nhập trong tháng */}
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
              Chi tiết đã nhập trong tháng ({item.details.length} lượt)
            </p>
            {item.details.length === 0 ? (
              <p className="rounded-xl bg-white px-3 py-2.5 text-xs text-slate-500 border border-slate-200/70">
                Chưa có lượt nhập sử dụng nào trong tháng này.
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                      <th className="px-3 py-2">Ngày nhập</th>
                      <th className="px-3 py-2">Mã Y tế</th>
                      <th className="px-3 py-2">Người nhập</th>
                      <th className="px-3 py-2 text-right">Số lượng</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {item.details.map((d, idx) => (
                      <tr
                        key={`${d.dateIso}-${d.mayte}-${idx}`}
                        className="hover:bg-teal-50/30"
                      >
                        <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                          {d.dateVn}
                        </td>
                        <td className="px-3 py-2">
                          <span className="font-mono font-semibold text-slate-900">
                            {d.mayte}
                          </span>
                          {d.serviceName && (
                            <span className="block text-[10px] text-slate-500 truncate max-w-[180px]">
                              {d.serviceName}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                          {d.enteredBy || "Không rõ"}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-teal-700 whitespace-nowrap">
                          {formatQty(d.qty)}{" "}
                          <span className="text-[10px] font-normal text-slate-500">
                            {item.unit}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Thông tin các lô đang tồn & hạn dùng FIFO */}
          {item.lots.length > 0 && (
            <div>
              <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-600">
                Lô đang tồn trong tủ (FIFO)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {item.lots.map((lot, idx) => {
                  const isExp = lot.daysLeft !== null && lot.daysLeft <= 0;
                  const isNear =
                    lot.daysLeft !== null &&
                    lot.daysLeft > 0 &&
                    lot.daysLeft <= 60;
                  return (
                    <span
                      key={`${lot.lotNo}-${idx}`}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-[11px] font-mono ${
                        isExp
                          ? "border-rose-300 bg-rose-50 text-rose-800 font-semibold"
                          : isNear
                            ? "border-amber-300 bg-amber-50 text-amber-900 font-semibold"
                            : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <span>Lô {lot.lotNo || "—"}</span>
                      <span>•</span>
                      <span>HD {lot.expiryVn}</span>
                      <span>•</span>
                      <strong>
                        SL {formatQty(lot.qty)}
                      </strong>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
