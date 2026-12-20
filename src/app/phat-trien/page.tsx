import Link from "next/link";
import { ClipboardCheck, Compass, HeartHandshake, HeartPulse, ShieldCheck, Sprout } from "lucide-react";
import { signIn } from "@/auth";
import { resolveRequestActor } from "@/lib/session";
import { isWeekendSurveyWindowOpen } from "@/lib/competency-framework";
import { buildOwnerPreviewParticipantList } from "@/lib/competency-owner-preview";
import { canActorAccessOsceTab, loadOsceRegistry } from "@/lib/osce-store";
import {
  CompetencyOtpLogoutButton,
  EmailOtpLoginCard,
} from "@/components/competency/email-otp-login-card";
import { MobileSurveyRunner } from "@/components/competency/mobile-survey-runner";
import { ManagerCompetencyDashboard } from "@/components/competency/manager-competency-dashboard";
import { OscePracticalPanel } from "@/components/competency/osce-practical-panel";
import { OwnerParticipantViewBar } from "@/components/competency/owner-participant-view-bar";
import { RelaxGardenPanel } from "@/components/competency/relax-garden-panel";
import { WeeklyTeamReportView } from "@/components/competency/weekly-team-report-view";
import { MobileBottomNav } from "@/components/mobile-portal/mobile-bottom-nav";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{ view?: string; tab?: string; t?: string; as?: string; sim?: string }>;
}

/**
 * [QWEN3] Trang Phát triển Năng lực Điều dưỡng (/phat-trien)
 * Tích hợp vào App Cá nhân hóa Mobile 4 tab (Tuần này • Nghỉ phép • Phát triển • Tập san).
 * Hỗ trợ mở trực tiếp bằng đường dẫn mã hóa (?t=<token>) không cần đăng nhập Google.
 */
export default async function CompetencyDevelopmentPage({ searchParams }: PageProps) {
  const { view, tab, t, as: asStaffParam, sim } = await searchParams;
  const { actor, oauthUser: user, otpSession, tokenPayload, appData } = await resolveRequestActor({
    token: t,
  });
  const windowStatus = isWeekendSurveyWindowOpen();

  if (!actor) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-teal-50/70 via-slate-50 to-white flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-7 shadow-xl border border-slate-200/80 text-center space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-100 text-teal-700">
            <HeartPulse className="h-7 w-7" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900">Góc Phát triển Nghề nghiệp</h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Soi gương tay nghề, theo dõi tiến bộ qua từng tuần và nhận gợi ý xử lý thực tế cho
              công việc của riêng bạn.
            </p>
          </div>

          <EmailOtpLoginCard />

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-[11px] uppercase">
              <span className="bg-white px-2.5 text-slate-400 font-medium">
                Hoặc nhân sự nội bộ phòng khám
              </span>
            </div>
          </div>

          <form
            action={async () => {
              "use server";
              await signIn("google", { redirectTo: "/phat-trien" });
            }}
          >
            <button
              type="submit"
              className="w-full rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition"
            >
              Đăng nhập bằng Google cơ quan
            </button>
          </form>
        </div>
      </div>
    );
  }

  const isExternalOnly = actor.capabilities.isExternalOnly;
  const isManager = actor.capabilities.isManager;
  const isProjectOwner = actor.capabilities.isProjectOwner;
  const osceRegistry = await loadOsceRegistry();
  const canSeeOsceTab = canActorAccessOsceTab(actor, osceRegistry);

  const activeView =
    view === "quan-ly" && isManager
      ? "quan-ly"
      : (view === "osce" || tab === "osce") && canSeeOsceTab
        ? "osce"
        : view === "giai-lao" || tab === "giai-lao"
          ? "giai-lao"
          : view === "tap-the" || tab === "tap-the"
            ? "tap-the"
            : "ca-nhan";

  const previewParticipants =
    isProjectOwner && appData ? buildOwnerPreviewParticipantList(appData) : [];
  const selfIsParticipant = previewParticipants.some(
    (p) => p.staffId === actor.staffId || (actor.email && p.email === actor.email),
  );
  const requestedPreviewStaffId =
    isProjectOwner && asStaffParam
      ? previewParticipants.find((p) => p.staffId === asStaffParam.trim())?.staffId || ""
      : "";
  const effectivePreviewStaffId = isProjectOwner
    ? requestedPreviewStaffId || (!selfIsParticipant ? previewParticipants[0]?.staffId || "" : "")
    : "";
  const simulateOpen = Boolean(
    isProjectOwner && effectivePreviewStaffId && (sim === "1" || sim === "true"),
  );

  const buildTabHref = (targetTab: "ca-nhan" | "tap-the" | "giai-lao" | "osce") => {
    const params = new URLSearchParams();
    if (targetTab === "tap-the") params.set("tab", "tap-the");
    if (targetTab === "giai-lao") params.set("tab", "giai-lao");
    if (targetTab === "osce") params.set("tab", "osce");
    if (tokenPayload && t) params.set("t", t);
    if (targetTab !== "osce" && isProjectOwner && effectivePreviewStaffId) {
      params.set("as", effectivePreviewStaffId);
    }
    if (targetTab !== "osce" && simulateOpen) params.set("sim", "1");
    const qs = params.toString();
    return qs ? `/phat-trien?${qs}` : "/phat-trien";
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-teal-50/60 via-slate-50 to-white pb-24 md:pb-12">
      <header className="sticky top-0 z-30 border-b border-teal-100/80 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
              <Compass className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 leading-tight">
                Phát triển Năng lực
              </h1>
              <p className="text-[11px] text-slate-500">
                Soi gương nghề nghiệp &amp; Tiến bộ mỗi tuần
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isExternalOnly && (
              <>
                <Link
                  href="/ca-nhan"
                  className="hidden md:inline-flex rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  App Cá nhân
                </Link>
                <Link
                  href="/dang-ky-phep"
                  className="hidden md:inline-flex rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Nghỉ phép
                </Link>
                <Link
                  href="/magazine"
                  className="hidden md:inline-flex rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Tập san
                </Link>
              </>
            )}
            {otpSession && !user && <CompetencyOtpLogoutButton />}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5 space-y-5">
        <div className="inline-flex flex-wrap rounded-2xl bg-white p-1 border border-slate-200/80 shadow-sm gap-1">
          <Link
            href={buildTabHref("ca-nhan")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeView === "ca-nhan"
                ? "bg-teal-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Compass className="h-3.5 w-3.5" />
            Khảo sát của tôi
          </Link>
          <Link
            href={buildTabHref("tap-the")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeView === "tap-the"
                ? "bg-teal-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <HeartHandshake className="h-3.5 w-3.5" />
            Thành quả Tập thể
          </Link>
          <Link
            href={buildTabHref("giai-lao")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
              activeView === "giai-lao"
                ? "bg-teal-600 text-white shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Sprout className="h-3.5 w-3.5" />
            Góc Giải Lao
          </Link>
          {canSeeOsceTab && (
            <Link
              href={buildTabHref("osce")}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeView === "osce"
                  ? "bg-teal-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ClipboardCheck className="h-3.5 w-3.5" />
              OSCE Thực tế
            </Link>
          )}
          {isManager && (
            <Link
              href="/phat-trien?view=quan-ly"
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                activeView === "quan-ly"
                  ? "bg-teal-600 text-white shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Quản lý & Kiểm duyệt
            </Link>
          )}
        </div>

        {isProjectOwner &&
          activeView !== "quan-ly" &&
          activeView !== "osce" &&
          previewParticipants.length > 0 && (
          <OwnerParticipantViewBar
            participants={previewParticipants}
            selectedStaffId={effectivePreviewStaffId}
            simulateOpen={simulateOpen}
            realWindowIsOpen={windowStatus.isOpen}
            activeView={activeView}
            selfIsParticipant={selfIsParticipant}
          />
        )}

        {activeView === "quan-ly" ? (
          <ManagerCompetencyDashboard isProjectOwner={isProjectOwner} />
        ) : activeView === "osce" && canSeeOsceTab ? (
          <OscePracticalPanel accessToken={tokenPayload ? t : undefined} />
        ) : activeView === "giai-lao" ? (
          <RelaxGardenPanel
            accessToken={tokenPayload ? t : undefined}
            previewStaffId={effectivePreviewStaffId || undefined}
          />
        ) : activeView === "tap-the" ? (
          <WeeklyTeamReportView mode="public" accessToken={tokenPayload ? t : undefined} />
        ) : (
          <MobileSurveyRunner
            accessToken={tokenPayload ? t : undefined}
            previewStaffId={effectivePreviewStaffId || undefined}
            simulateOpen={simulateOpen}
          />
        )}
      </main>

      <MobileBottomNav surveyOpen={windowStatus.isOpen} externalOnly={isExternalOnly} />
    </div>
  );
}
