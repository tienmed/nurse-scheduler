"use client";

import { Mail } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { sendWeeklyScheduleEmailAction } from "@/app/actions";

interface SendWeeklyEmailButtonProps {
  weekStart: string;
  returnTo?: string;
  className?: string;
}

export function SendWeeklyEmailButton({
  weekStart,
  returnTo,
  className,
}: SendWeeklyEmailButtonProps) {
  return (
    <form action={sendWeeklyScheduleEmailAction} className="inline-block">
      <input type="hidden" name="weekStart" value={weekStart} />
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      <SubmitButton
        variant="outline"
        pendingText="Đang gửi email..."
        confirmMessage={`Bạn có chắc chắn muốn gửi email Bảng phân công Lịch tuần này tới BS. Tiến (tienmed@gmail.com) và Đặng Nhân Nghĩa (nghiadn.pk@pnt.edu.vn)?`}
        className={`border-indigo-200 bg-indigo-50 text-indigo-700 hover:border-indigo-300 hover:bg-indigo-100 ${className || ""}`}
        title="Gửi email bảng phân công lịch tuần gợi ý tới BS. Tiến và Đặng Nhân Nghĩa"
      >
        <Mail className="h-4 w-4 text-indigo-600" />
        <span>Gửi Lịch tuần (Tiến & Nghĩa)</span>
      </SubmitButton>
    </form>
  );
}
