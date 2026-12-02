import { Suspense } from "react";
import type { Metadata } from "next";
import ConsentVerifyClient from "./consent-verify-client";

export const metadata: Metadata = {
  title: "Xác thực tự nguyện tham gia | NurseFlow",
  description:
    "Xác thực tự nguyện tham gia Dự án phát triển năng lực nghề nghiệp Điều dưỡng năm 2027 - Phòng khám Đa khoa Trường ĐHYK Phạm Ngọc Thạch.",
};

export default function ProjectConsentVerifyPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-slate-50 px-4 py-12 text-center text-sm text-slate-600">
          Đang tải trang xác thực...
        </main>
      }
    >
      <ConsentVerifyClient />
    </Suspense>
  );
}
