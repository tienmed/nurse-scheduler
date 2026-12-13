import Link from "next/link";
import { redirect } from "next/navigation";
import { CalendarDays, Settings2, Trash2 } from "lucide-react";
import {
  saveScheduleRuleAction,
  saveHolidayAction,
  deleteHolidayAction,
} from "@/app/actions";
import { AppShell } from "@/components/app-shell";
import { AuthRequiredState } from "@/components/auth-required-state";
import { EmptyState } from "@/components/empty-state";
import { Pill } from "@/components/pill";
import { PositionMatrix } from "@/components/position-matrix";
import { SubmitButton } from "@/components/submit-button";
import { SurfaceSection } from "@/components/surface-section";
import { VnDatePicker } from "@/components/ui/vn-date-picker";
import { DEFAULT_SCHEDULE_RULES, SHIFT_LABELS, WEEKDAY_LABELS } from "@/lib/constants";
import { getAppData } from "@/lib/repository";
import { canEdit, getUserContext } from "@/lib/session";

interface TemplatePageProps {
  searchParams: Promise<{
    message?: string;
    error?: string;
  }>;
}

export default async function TemplatePage({ searchParams }: TemplatePageProps) {
  const { message, error } = await searchParams;
  const { authEnabled, user } = await getUserContext({ required: false });
  if (authEnabled && !user) {
    return (
      <AppShell
        currentPath="/template"
        title="Cấu hình lịch"
        description="Thiết lập ma trận đóng/mở phòng, bật/tắt ca làm việc và danh sách ngày nghỉ lễ phục vụ tự động xếp lịch tuần."
        authEnabled={authEnabled}
        user={user}
        message={message}
        error={error}
      >
        <AuthRequiredState returnTo="/template" />
      </AppShell>
    );
  }

  if (!canEdit(user!.role)) {
    redirect("/leave");
  }

  const currentUser = user!;
  const data = await getAppData();
  const editable = canEdit(currentUser.role);
  const scheduleRules = data.scheduleRules.length > 0 ? data.scheduleRules : DEFAULT_SCHEDULE_RULES;
  const activeStaff = data.staff.filter((member) => member.active);
  const readyForConfig = data.positions.length > 0 && activeStaff.length > 0;

  return (
    <AppShell
      currentPath="/template"
      title="Cấu hình lịch"
      description="Thiết lập ma trận đóng/mở phòng, bật/tắt ca làm việc và danh sách ngày nghỉ lễ phục vụ tự động xếp lịch tuần."
      authEnabled={authEnabled}
      user={currentUser}
      message={message}
      error={error}
    >
      <div className="space-y-6">
        {/* Ma trận vị trí - Full Width */}
        <SurfaceSection
          eyebrow="Tùy chỉnh vị trí"
          title="Ma trận Đóng/Mở vị trí"
          description="Tích chọn (check) để Mở vị trí, bỏ chọn để Đóng vị trí. Hệ thống sẽ không xếp lịch cho các vị trí bị đóng."
          collapsible
          defaultOpen={true}
        >
          <PositionMatrix
            positions={data.positions}
            scheduleRules={scheduleRules}
            positionRules={data.positionRules}
            editable={editable}
            returnTo="/template"
          />
        </SurfaceSection>

        <div className="grid gap-6 xl:grid-cols-2">
          {/* Quy tắc vận hành */}
          <SurfaceSection
            eyebrow="Quy tắc vận hành"
            title="Bật hoặc tắt ca làm"
            description="Dùng phần này để mô tả thực tế của khoa hoặc phòng. Khi một ca bị tắt, hệ thống sẽ không sinh ca đó trong tuần mới."
          >
            <div className="space-y-3">
              {scheduleRules
                .filter((r) => r.dayOfWeek !== 6)
                .map((rule) => (
                  <div
                    key={rule.id}
                    className="flex items-center justify-between rounded-[22px] border border-slate-200/80 bg-slate-50/80 px-4 py-4 text-sm"
                  >
                    <div>
                      <p className="font-medium text-slate-900">
                        {WEEKDAY_LABELS[rule.dayOfWeek]} · {SHIFT_LABELS[rule.shift]}
                      </p>
                      <p className="text-slate-500">{rule.label || "Quy tắc mặc định"}</p>
                    </div>
                    <Pill tone={rule.active ? "emerald" : "amber"}>
                      {rule.active ? "Đang bật" : "Đang tắt"}
                    </Pill>
                  </div>
                ))}
            </div>
            <form action={saveScheduleRuleAction} className="mt-5 grid gap-4 border-t border-slate-200 pt-5">
              <input type="hidden" name="returnTo" value="/template" />
              <div className="grid grid-cols-2 gap-4">
                <label className="space-y-2 text-sm text-slate-700">
                  <span className="font-medium">Ngày trong tuần</span>
                  <select
                    name="dayOfWeek"
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-teal-500"
                    defaultValue="1"
                    disabled={!editable}
                  >
                    {[1, 2, 3, 4, 5].map((dayOfWeek) => (
                      <option key={dayOfWeek} value={dayOfWeek}>
                        {WEEKDAY_LABELS[dayOfWeek]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-2 text-sm text-slate-700">
                  <span className="font-medium">Ca</span>
                  <select
                    name="shift"
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-teal-500"
                    defaultValue="morning"
                    disabled={!editable}
                  >
                    {Object.entries(SHIFT_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="space-y-2 text-sm text-slate-700">
                <span className="font-medium">Trạng thái</span>
                <select
                  name="active"
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-teal-500"
                  defaultValue="true"
                  disabled={!editable}
                >
                  <option value="true">Bật</option>
                  <option value="false">Tắt</option>
                </select>
              </label>
              <label className="space-y-2 text-sm text-slate-700">
                <span className="font-medium">Nhãn hiển thị</span>
                <input
                  name="label"
                  className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-teal-500"
                  placeholder="Ví dụ: chiều thứ 7 chỉ mở khi tăng tải"
                  disabled={!editable}
                />
              </label>
              <SubmitButton variant="outline" disabled={!editable}>
                Lưu quy tắc ca làm
              </SubmitButton>
            </form>
          </SurfaceSection>

          {/* Quản lý Ngày nghỉ (Holidays) */}
          <SurfaceSection
            eyebrow="Ngày nghỉ lễ"
            title="Quản lý Ngày nghỉ (Holidays)"
            description="Định nghĩa các ngày nghỉ lễ trong năm. Hệ thống sẽ tự động loại trừ các ngày này khỏi lịch làm việc và không tính công/phép."
          >
            <div className="space-y-4">
              {data.holidays.length > 0 ? (
                <div className="overflow-hidden rounded-[24px] border border-slate-200/80">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-slate-500">
                      <tr>
                        <th className="px-4 py-3 font-medium">Ngày</th>
                        <th className="px-4 py-3 font-medium">Tên ngày lễ</th>
                        <th className="px-4 py-3 font-medium text-right">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {data.holidays.map((holiday) => (
                        <tr key={holiday.id}>
                          <td className="px-4 py-3 font-medium text-slate-900">{holiday.date}</td>
                          <td className="px-4 py-3 text-slate-500">{holiday.name}</td>
                          <td className="px-4 py-3 text-right">
                            <form action={deleteHolidayAction}>
                              <input type="hidden" name="id" value={holiday.id} />
                              <input type="hidden" name="returnTo" value="/template" />
                              <button
                                type="submit"
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                                title="Xóa ngày nghỉ"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </form>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="rounded-[24px] border border-dashed border-slate-200 bg-slate-50/50 p-6 text-center text-sm text-slate-500">
                  Chưa có ngày nghỉ lễ nào được định nghĩa.
                </div>
              )}

              <form action={saveHolidayAction} className="mt-4 grid gap-4 border-t border-slate-200 pt-5">
                <input type="hidden" name="returnTo" value="/template" />
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2 text-sm text-slate-700">
                    <span className="font-medium block">Ngày (dd/mm/yyyy)</span>
                    <VnDatePicker
                      name="date"
                      accent="teal"
                      ariaLabel="Ngày nghỉ lễ (dd/mm/yyyy)"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-teal-500"
                      required
                      disabled={!editable}
                    />
                  </div>
                  <label className="space-y-2 text-sm text-slate-700">
                    <span className="font-medium">Tên ngày lễ</span>
                    <input
                      name="name"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-teal-500"
                      placeholder="Ví dụ: Tết Nguyên Đán"
                      required
                      disabled={!editable}
                    />
                  </label>
                </div>
                <label className="space-y-2 text-sm text-slate-700">
                  <span className="font-medium">Ghi chú (Không bắt buộc)</span>
                  <input
                    name="note"
                    className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-teal-500"
                    placeholder="Ghi chú thêm nếu cần"
                    disabled={!editable}
                  />
                </label>
                <SubmitButton variant="outline" disabled={!editable} className="w-full">
                  <CalendarDays className="h-4 w-4" />
                  Thêm ngày nghỉ
                </SubmitButton>
              </form>

              <div className="rounded-[24px] bg-teal-50/50 p-5 border border-teal-100 ring-1 ring-teal-200/50">
                <h4 className="flex items-center gap-2 text-sm font-bold text-teal-900">
                  <Settings2 className="h-4 w-4" />
                  Lưu ý vận hành
                </h4>
                <ul className="mt-3 space-y-2 text-sm text-teal-800/80">
                  <li className="flex gap-2">
                    <span className="font-bold underline">1.</span>
                    <span>Chủ Nhật và chiều Thứ 7 được hệ thống mặc định coi là ngày nghỉ.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-bold underline">2.</span>
                    <span>Ngày nghỉ lễ (Holiday) sẽ ghi đè lịch làm việc của mọi vị trí trong ngày đó và không trừ ngày phép.</span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-bold underline">3.</span>
                    <span>Hệ thống tự động xếp lịch tuần dựa trên lịch bác sĩ thực tế, thói quen 1–2 tuần gần nhất, kinh nghiệm tích lũy và cấu hình Đóng/Mở phòng tại đây.</span>
                  </li>
                </ul>
              </div>
            </div>
          </SurfaceSection>
        </div>
      </div>

      {!readyForConfig ? (
        <EmptyState
          icon={Settings2}
          title="Cấu hình lịch sẽ hoạt động đầy đủ khi có dữ liệu gốc"
          description="Hãy nhập danh sách nhân sự và vị trí làm việc trước khi thiết lập ma trận đóng/mở phòng và quy tắc ca làm."
          action={
            <Link
              href="/staff"
              className="inline-flex items-center rounded-2xl bg-white px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-slate-100"
            >
              Thêm dữ liệu gốc
            </Link>
          }
          tips={[
            "Nhập nhân sự ở trang Nhân sự.",
            "Thiết lập vị trí làm việc và định mức nhân sự ở trang Khu vực.",
          ]}
        />
      ) : null}
    </AppShell>
  );
}
