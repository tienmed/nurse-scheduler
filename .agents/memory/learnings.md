# Nhật Ký Bài Học Kinh Nghiệm Dự Án (NurseFlow Learnings)

> **Mục đích:** Lưu trữ các bài học nguyên tử (Atomic Learnings) về nghiệp vụ điều phối điều dưỡng, cơ sở dữ liệu Google Sheets, và quy chuẩn giao diện để Agent Antigravity không bao giờ mắc lại sai lầm cũ và luôn hành động chính xác.

---

## 📌 Danh Mục Bài Học Cốt Lõi (P0)

### [P0-OPS-13] Kiểm Định `tsc` Từ `$env:TEMP` Khi Thiếu `node_modules`, Khắc Phục `TS2677` Trên `Promise<T | null>` & Theo Dõi Vercel Qua GitHub API
- **Ngày ghi nhận:** 2026-12-07
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Bản push `9943963` bị fail Vercel build do 2 lỗi TypeScript: `independent-expert-panel.ts` dùng `satisfies Phase1ExpertRunItem<T>` trong `.map(async ...)` làm suy luận `NonNullable<T>` xung đột với type predicate (`TS2677`), và `tests/unit/competency-icn.test.ts` truyền sai tên field `perDomainCounts` (đúng là `countsByDomain` + `focusReason`) cùng thiếu 3 field của `StaffPositionMatrix`.
  2. Trên máy Windows cách ly `node_modules` khỏi OneDrive, chạy `tsc` trong thư mục dự án bị vướng `node_modules\typescript\bin\tsc` rỗng, `npx.ps1` bị chặn ExecutionPolicy, còn `vercel ls` treo chờ OAuth vì máy chưa đăng nhập Vercel CLI.
- **Quy tắc bắt buộc:**
  1. Trước khi `git push`, chạy `tsc --noEmit` sạch qua `npx.cmd` từ `$env:TEMP` trỏ vào `tsconfig.json` dự án để xác nhận `0` lỗi TypeScript nội bộ.
  2. Luôn khai báo kiểu trả về tường minh `Promise<T | null>` cho callback `async` trước khi lọc bằng type predicate `.filter((x): x is T => x !== null)`.
  3. Khi máy chưa đăng nhập Vercel CLI, theo dõi trạng thái deploy qua GitHub Status API (`/commits/<sha>/statuses`) và xác minh Production `HTTP 200 OK` bằng Node `fetch`.
- **Phạm vi áp dụng:** [TypeScript Strict | Vercel CI/CD | Windows OneDrive | Multi-Machine Git]

---

### [P0-UI-03] Chống Tràn Viền Ngang Mobile Trong CSS Grid/Flex (`min-w-0` + `break-words`) & Lọc URL Trích Dẫn Nội Bộ Giả (`.internal`)
- **Ngày ghi nhận:** 2026-12-07
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Trên màn hình mobile của `ManagerCompetencyDashboard` (`src/components/competency/manager-competency-dashboard.tsx`), khung **So sánh hiệu quả theo vị trí đã khảo sát** dùng `truncate` (`white-space: nowrap`) bên trong CSS Grid (`lg:col-span-2`, `grid sm:grid-cols-2`) nhưng thiếu `min-w-0` ở cả cột grid cha lẫn item con, khiến tên vị trí dài (VD: `Kiểm soát & giám định hồ sơ BHYT ngoại trú (QĐ 130/QĐ-BYT)`) đẩy phình toàn bộ khung vượt ra ngoài viền màn hình.
  2. Bài khảo sát cuối của Tạp chí Số 1 (`art-survey-01`) gắn link trích dẫn giả `https://nurseflow.internal/survey/issue-01` khiến người dùng bấm **Xem nguồn** bị lỗi không tìm thấy máy chủ.
- **Quy tắc bắt buộc:**
  1. **Luôn đặt `min-w-0` trên mọi CSS Grid/Flex item chứa văn bản dài** và ưu tiên `min-w-0 flex-1 break-words leading-snug` thay vì `truncate` cho tên vị trí/nhãn nghiệp vụ dài trên mobile (kèm `shrink-0 tabular-nums` cho cột số điểm bên phải).
  2. **Tuyệt đối không dùng URL nội bộ/placeholder (`.internal`, `.local`, `localhost`, `example.com`) trong `citations[].url`:** Nguồn khảo sát nội bộ bỏ trống `url` (`Citation.url?: string`); cả Web (`IssueDetailViewer`) và Email (`renderCitationHtml`) bắt buộc lọc qua `isPublicReferenceUrl(c.url)` từ `src/lib/magazine-template.ts` trước khi render thẻ `<a>`.
- **Phạm vi áp dụng:** [Competency UI | Mobile Responsive | Magazine Citations | Email Template]

---

### [P0-OPS-12] Dọn `.git/index.lock` Trên OneDrive, Tiền Kiểm `tsc` + Merge Đa Máy & Kiểm Tra HTTP Vercel Bằng Node `fetch`
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Tệp `.git/index.lock` 0-byte mồ côi mang thuộc tính OneDrive (`Pinned | ReparsePoint`) có thể kháng lệnh PowerShell `Remove-Item -Force`.
  2. Khi làm việc luân phiên đa máy trên OneDrive (`Thinkpad X280` / `BSTIEN-LAPTOP`), nhánh `origin/main` dễ phân kỳ với `HEAD` local, đồng thời các chỉnh sửa type mới (như `WeeklyAssignment`, `bhytFocus`, `prefersOvertime`, `CompetencyQuestion.id`) có thể làm fail Vercel build nếu không chạy `tsc --noEmit` trước khi push.
  3. Trên Windows, `curl.exe` (`exit 60` Schannel) và PowerShell `Invoke-WebRequest` dễ báo lỗi chứng chỉ/redirect 308 khi kiểm tra URL Production Vercel.
- **Quy tắc bắt buộc:**
  1. Nếu gặp `.git/index.lock` mà `Get-Process git` trống và `Remove-Item -Force` không xóa được, dùng `cmd /c del /f /a ".git\index.lock"` để dọn sạch trước khi chạy lại `git add`/`git commit`.
  2. Trước khi `git push origin main`, luôn chạy `npx tsc --noEmit` + `npm run build`, sau đó `git fetch origin` và hợp nhất sạch với `origin/main` (ưu tiên giữ bản đầy đủ mới nhất của `scripts/` và `.agents/memory/learnings.md`).
  3. Sau khi `npx vercel inspect <url>` báo `● Ready`, xác minh mã phản hồi Production bằng `node -e "fetch('<prod-url>').then(r=>console.log('HTTP', r.status, r.statusText))"`.
- **Phạm vi áp dụng:** [Git Multi-Machine | OneDrive Lock | Vercel CI/CD Verification]

---

### [P0-OPS-12] Tách 2 Mảng Định Hướng Độc Lập (Đánh Giá Đa Vị Trí — Tính Thích Ứng & Chuyên Sâu — Khả Năng Bền Vững) & Narrowing Closure TypeScript
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Thiết kế cũ gộp `explore` ("Đánh giá đa vị trí") và `specialize` ("Chuyên sâu") thành 2 chế độ loại trừ nhau trên cùng 1 mảng `targets[]` và lọc bỏ `primaryGroup` trong `competency-fallback-bank.ts`, không đáp ứng nghiệp vụ thực tế coi đây là **2 mảng độc lập** (Đánh giá đa vị trí = tính thích ứng; Chuyên sâu = khả năng bền vững lâu dài kể cả ở vị trí chính hiện tại).
  2. Gán biến ngoài (`tpl`, `activeCrossTarget`) bên trong hàm lồng closure khiến TypeScript control-flow narrowing suy luận sai kiểu `never`/`undefined`; đồng thời nhánh sinh khảo sát on-demand trong `src/app/api/competency/survey/route.ts` cần luôn đồng bộ ánh xạ cấu hình định hướng giống `pregenerate/route.ts` và lược bỏ thông tin định hướng nội bộ khỏi payload trả về trình duyệt Điều dưỡng.
- **Quy tắc bắt buộc:**
  1. Giữ logic thuần chuẩn hóa/cân đối ngân sách câu hỏi trong `src/lib/competency-orientation.ts` (`normalizeOrientationEntry`, `buildOrientationConfigFromInput`, `computeOrientationQuestionBudgets`), bảo đảm tương thích ngược dữ liệu `crosstrain-targets` cũ và không đổi `SHEET_HEADERS`.
  2. Trong hàm chọn câu hỏi (`competency-fallback-bank.ts`), luôn trả về object kết quả từ helper thay vì mutate biến ngoài closure để tránh lỗi TypeScript narrowing trên Vercel build.
  3. Ẩn hoàn toàn nhãn 2 mảng định hướng ở cả giao diện (`mobile-survey-runner.tsx`) lẫn JSON payload (`survey/route.ts` → `personalFocus`) gửi xuống Điều dưỡng.
- **Phạm vi áp dụng:** [Competency Orientation | AI Tier 1 Local | Fallback Bank | TypeScript Strict | Privacy]

---

### [P0-MAGAZINE-02] Lồng Ghép Chuyên Đề ICN 2026 Vào Chuỗi 6 Số Tập San (Số 2–7), Chọn Số Tuần Tự & Đồng Bộ Khảo Sát Năng Lực
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Khi biên tập sẵn nhiều số Tập san trạng thái `draft` (Số 2 → Số 7) trong `data/magazine-issues.json`, cơ chế cũ `issues[0]` trong `scripts/email-magazine-broadcast.mjs`, `/api/cron/magazine-broadcast/route.ts` và `getLatestMagazineDigest()` sẽ chọn nhầm số `issueNumber` lớn nhất (Số 7) thay vì số kế tiếp đến hạn (Số 2), đồng thời điều dưỡng thường thấy trước các số `draft` chưa phát hành trên `/magazine`.
  2. Khi chạy `scripts/email-magazine-broadcast.mjs` qua `node --import ./scripts/register-alias.mjs` trên Node v26, import tương đối không đuôi `./magazine-issues-2026-2027` trong `src/lib/magazine-data.ts` gây lỗi `ERR_MODULE_NOT_FOUND` vì hook alias chỉ tự nối `.ts` cho đường dẫn `@/`.
- **Quy tắc bắt buộc:**
  1. Giữ nguyên bản sắc & cấu trúc 5 chuyên mục Tập san Điều dưỡng Ngoại trú (`policy`, `clinical`, `evidence`, `casestudy`, `qa_survey`) và bảo toàn Số 1 (`issue-01-2026`); lồng ghép tự nhiên thông điệp ICN 2026 (3 kỳ CBE + 3 kỳ Preceptor/Mentorship & Chống kiệt sức) qua `src/lib/magazine-issues-2026-2027.ts` (luôn import bằng alias `@/lib/magazine-issues-2026-2027`).
  2. Mọi luồng phát hành tự động (`email-magazine-broadcast.mjs`, `/api/cron/magazine-broadcast`) bắt buộc dùng `getNextIssueForBroadcast()` để gửi đúng thứ tự tuần tự Số 2 → 3 → ... → 7; trang `/magazine` và `/magazine/[id]` chỉ hiển thị số `draft` cho Quản lý (`editable`), ẩn với điều dưỡng thường.
  3. Khảo sát năng lực hàng tuần đồng bộ tự động qua `getActiveMagazineIssuesForCompetency()` trong `competency-ai.ts` và 12 tình huống SJT chuẩn 5 bậc Benner tại `src/lib/competency-icn-bank.ts` (tuân thủ ranh giới 11 nhóm vị trí, cân bằng độ dài 5 phương án 18–42 từ).
- **Phạm vi áp dụng:** [Nursing Magazine | ICN 2026 CBE & Mentorship | Broadcast Scheduling | Competency Survey]

---

### [P0-OPS-11] Theo Dõi Đủ 4 Trạng Thái Tham Gia Đánh Giá Năng Lực & Kiểm Định Nhanh Node ESM Trên Node v26
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Trang quản lý năng lực của Chủ dự án (`GET /api/competency/admin` + `ManagerCompetencyDashboard`) trước đây chỉ dựa vào `completedWeeksCount` (`store.summaries`), khiến các thành viên đã có bộ khảo sát và đang làm dở (`responses > 0`, chưa bấm hoàn tất) bị ẩn như người chưa làm.
  2. Trên máy Windows cài Node v26.14 + OneDrive Files On-Demand, Vitest 5.1 gặp lỗi worker `TypeError: Cannot read properties of undefined (reading 'config')` và `tsc`/`eslint` dễ timeout nếu `node_modules` chưa pin cục bộ; `graphify` cài trong `$env:USERPROFILE\.local\bin\graphify.exe` có thể không nằm trong PATH mặc định.
- **Quy tắc bắt buộc:**
  1. Luôn tính và hiển thị đủ **4 trạng thái tham gia** tuần hiện tại qua module thuần `src/lib/competency-participation.ts`: `completed` (Đã hoàn tất), `in_progress` (Đang làm dở — đếm `questionIndex` duy nhất tránh đếm trùng khi đổi đáp án), `not_started` (Đã có đề, 0 câu), `no_survey` (Chưa sinh đề), áp dụng cho cả nội bộ và thành viên ngoài PK bật kênh `competency`.
  2. Mốc tương tác gần nhất (`lastActivityAt`) chỉ tính khi `completed` hoặc `in_progress`, hiển thị chuẩn VN `dd/mm/yyyy, hh:mm:ss` (`Intl.DateTimeFormat('en-GB', { hourCycle: 'h23' }).formatToParts` + guard `24 → 00`); không đổi cấu trúc cột Google Sheets (`SHEET_HEADERS`).
  3. Khi Vitest 5.1 lỗi worker trên Node v26, luôn giữ logic nghiệp vụ thuần trong `src/lib/*` để kiểm định tức thì (`< 1s`) bằng `node --import ./scripts/register-alias.mjs`, và chạy `graphify` bằng đường dẫn động `"$env:USERPROFILE\.local\bin\graphify.exe"` kèm `$env:GRAPHIFY_BACKEND='none'`.
- **Phạm vi áp dụng:** [Competency Dashboard | Participation Tracking | Pure Logic Testing | Graphify Windows]

---

### [P0-OPS-10] PWA Web Push Nhắc Khảo Sát 20:00 Chủ Nhật (Không Gửi Email), Dynamic Import `web-push` & Tách Logic Thuần Cho Vitest
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Cần gửi thông báo đẩy trực tiếp lên điện thoại cá nhân lúc **20:00 Chủ Nhật** chỉ khi điều dưỡng còn bài khảo sát tuần chưa hoàn thành (không gửi email).
  2. Gói `web-push` là CommonJS; `import webpush from "web-push"` ở top-level bị lỗi `does not provide an export named 'default'` khi chạy kịch bản Node ESM qua `scripts/register-alias.mjs`. Đồng thời, import trực tiếp module có kéo `next/cache` vào Vitest 5.1 gây lỗi môi trường worker mặc định.
- **Quy tắc bắt buộc:**
  1. Luôn tách hàm thuần không phụ thuộc Next.js/Google Sheets sang `*-logic.ts` (`src/lib/push-logic.ts`), nạp `web-push` bằng dynamic `await import("web-push")` (`mod.default || mod`), và chạy Vitest trên Windows với `--pool=forks` khi cần cách ly worker.
  2. Lưu `WebPushSubscriptionRecord` bằng marker row `push-subscriptions-global` trên `competency_surveys` (không đổi `SHEET_HEADERS`), tự động dọn thiết bị trả `HTTP 404/410`, và loại trừ `sw.js`, `icons/` khỏi `src/proxy.ts`.
  3. Đăng ký tác vụ thứ 11 **`NurseFlow_Survey_Sunday_Reminder_2000`** (`20:00` Chủ Nhật, `wscript.exe //B //NoLogo`, `Priority = 4`); trên Vercel Production cần khai báo 3 biến `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
- **Phạm vi áp dụng:** [PWA Web Push | Service Worker | Windows Task Scheduler | Node ESM | Vitest]

---

### [P0-OPS-09] Hệ Thống 2 Bảng Đánh Giá Tuần Qua Tổ Thẩm Định 6 Chuyên Gia (11:30 Thứ Hai) & Shim Next.js Cho Script Node Local
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Cần tự động tạo 2 bảng đánh giá sau mỗi tuần khảo sát năng lực: **Bảng 1 (Chủ dự án)** theo dõi giai đoạn, tiến triển theo thời gian và từng đối tượng; **Bảng 2 (Tập thể)** tổng quát giúp tập thể thấy rõ giá trị dự án mang lại và **ẩn danh 100%** (0% tên, email, mã nhân sự, điểm cá nhân). Cả 2 bảng bắt buộc đi qua **Tổ thẩm định 6 chuyên gia độc lập** (`I-CVI >= 0.83`, 3 chuyên gia lõi + 3 liên ngành, chạy 100% AI Tầng 1 Local `0đ` kèm fallback deterministic).
  2. Khi chạy script Node local (`scripts/run-survey-weekly-eval.mjs`) trực tiếp qua `scripts/register-alias.mjs`, các module dùng chung (`src/lib/google-sheets.ts`, `src/lib/repository.ts`) import `next/cache` và `next/headers` gây lỗi `ERR_MODULE_NOT_FOUND` ngoài runtime Next.js.
  3. Trong `src/lib/competency-framework.ts`, `COMPETENCY_DOMAINS` dùng thuộc tính `shortLabel` và `fullLabel` (không có `label`), còn `StaffMember.role` chỉ nhận `"admin" | "coordinator" | "viewer"`.
- **Quy tắc bắt buộc:**
  1. **Tác vụ tự động thứ 10 (`NurseFlow_Survey_Weekly_Eval_Mon1130`):** Chạy `11:30` Thứ Hai hằng tuần qua Windows Task Scheduler cục bộ (`wscript.exe //B //NoLogo`), chỉ lưu lên Google Sheets để hiển thị Web (không gửi email tự động; gửi email tay qua nút bấm trên `/phat-trien?view=quan-ly`).
  2. **Lưu trữ không đổi cột Google Sheets:** Lưu 2 bảng đánh giá bằng marker rows `weekly-eval-owner-${weekKey}` (`__eval_owner__`) và `weekly-eval-team-${weekKey}` (`__eval_team__`) trên `competency_surveys`; API `scope=team` chỉ trả `WeeklyTeamEvaluationReport` đã qua cổng `auditTeamReportPrivacy`.
  3. **Shim `next/cache` và `next/headers` trong `scripts/register-alias.mjs`:** Cho phép mọi kịch bản Node local import trực tiếp module `@/lib/*` mà không cần vòng qua HTTP/Vercel timeout.
  4. **Đối chiếu `types.ts` & `COMPETENCY_DOMAINS` trước khi `git push`:** Luôn dùng `COMPETENCY_DOMAINS[code].fullLabel` / `.shortLabel` và kiểm tra khớp `StaffMember` / `Position` interface để tránh lỗi TypeScript trên Vercel build.
- **Phạm vi áp dụng:** [Competency Weekly Reports | 6-Expert Panel | Privacy Audit | Windows Task Scheduler | Node ESM Shims]

---

### [P0-OPS-08] Chuyển Toàn Bộ 9 Tác Vụ Tự Động Về Windows Task Scheduler Cục Bộ Chạy Ngầm & Pin OneDrive `googleapis`
- **Ngày ghi nhận:** 2026-12-06
- **Bối cảnh & Nguyên nhân gốc rễ:**
  1. Người dùng chuyển toàn bộ tự động hóa về chạy cục bộ trên Windows Task Scheduler (`ServerLaptop`) và dọn sạch cron trên `cron-job.org` (0 job), Vercel Schedules (0 job), giữ `.github/workflows/scheduled-tasks.yml` ở chế độ `workflow_dispatch`.
  2. Các tệp `.bat` cũ dùng `--env-file=email.env` gây lỗi khi máy chỉ đồng bộ `.env.local` (chứa đủ SMTP), đồng thời gán trực tiếp `.bat` vào Task Scheduler vi phạm `[P0-NO-CONSOLE-FLASH]`.
  3. Thư mục `node_modules\googleapis` nằm trong OneDrive ở chế độ Files On-Demand (`ReparsePoint`) làm lần `import('googleapis')` đầu tiên bị treo ~5 phút.
- **Quy tắc bắt buộc:**
  1. Cài đặt đa máy qua `scripts/install-all-local-tasks.ps1` (9 tác vụ `NurseFlow_*`, đã bỏ `NurseFlow_Daily_Notify`), 100% bọc `wscript.exe //B //NoLogo "<root>\scripts\run-task-silent.vbs" <task-key>` gọi `scripts/local-task-runner.mjs` (nạp `--env-file-if-exists=.env.local --env-file-if-exists=email.env`, `windowsHide: true`, ghi log chuẩn VN `dd/mm/yyyy, hh:mm:ss` vào `%LOCALAPPDATA%\NurseScheduler\logs` ngoài OneDrive).
  2. Ghim cục bộ (`attrib -U +P`) `.env.local`, `scripts`, `src` và các gói lõi trong `node_modules` (`googleapis`, `googleapis-common`, `google-auth-library`, `gaxios`, `nodemailer`, `date-fns`, `exceljs`, `zod`) để giảm thời gian nạp `googleapis` từ ~297s xuống ~4.4s.
  3. Dùng Global Skill `/calendar` (`%OneDrive%\Projects\_GLOBAL_RULES\skills-shared\calendar\SKILL.md`) để xem nhanh lịch biểu chạy của mọi dự án sắp xếp từ gần tới xa.
  4. **Lưu ý còn mở:** 3 tác vụ khảo sát cuối tuần (`survey-pregenerate`, `survey-review-email`, `survey-saturday-invite`) hiện gọi API Production bằng `CRON_SECRET`; nếu `CRON_SECRET` trong `.env.local` lệch với Vercel (`HTTP 401`) cần đồng bộ lại `CRON_SECRET` hoặc chuyển sang chạy thuần local trước Thứ Sáu `11/12/2026`.
- **Phạm vi áp dụng:** [Windows Task Scheduler | OneDrive Sync | Silent Background Runner | Global Skill /calendar]

---

### [P0-OPS-07] Chuyển Cron Sang `cron-job.org` & Phân Tách Nghiệp Vụ Bộ Câu Hỏi Khảo Sát (KHNV / Đo Sinh Hiệu / Phòng Khám)
- **Ngày ghi nhận:** 2026-12-04
- **Sự cố thực tế & Nguyên nhân gốc rễ:**
  1. Workflow `.github/workflows/scheduled-tasks.yml` trên GitHub Actions bị kẹt đăng ký / bỏ lượt im lặng (`silent drop` — 0 lượt `event: schedule` dù đã đổi phút lẻ).
  2. Trong `src/lib/competency-fallback-bank.ts`, nhiều tình huống lâm sàng dùng chung (như `c1-post-visit-edu` tư vấn thuốc, `c1-wait-elderly` chờ khám, `c1-privacy-sensitive` khu chờ, `p1-red-flags-triage` đo sinh hiệu, `p1-legal-documentation` ghi chép kỹ thuật) thiếu `onlyGroups`/`excludeGroups` nên bị gán nhầm vào `KHNV`; câu `c1-anxious-procedure` (làm thủ thuật/lấy máu) dùng `{adjacent}` khiến biến thay thế rơi vào `"Đo sinh hiệu"`; tên phòng chuyên khoa bị gọi `"khu vực Dị ứng - Miễn dịch"` thay vì `"Phòng khám Dị ứng - Miễn dịch"`; tình huống bàn giao hồ sơ giữa 2 phòng không phản ánh đúng luồng chuyển cận lâm sàng ngoại trú (lấy máu, X-quang, siêu âm).
  3. Màn hình kiểm duyệt câu hỏi chỉ có nút *Gắn cờ* mà thiếu ô nhập `note` dù backend `regenerateSingleQuestionWithAI` đã hỗ trợ tham số `managerNote`.
- **Quy tắc bắt buộc (chi tiết tại `.agents/rules/outpatient_competency_and_cron_rules.md`):**
  1. **Lịch tự động chạy trên `cron-job.org`** (`Asia/Ho_Chi_Minh`, `POST`, header `Authorization: Bearer <CRON_SECRET>` hoặc `x-cron-secret`); gỡ `schedule:` khỏi `.github/workflows/scheduled-tasks.yml` (chỉ giữ `workflow_dispatch`) để chống chạy trùng.
  2. **Phân tách chặt `onlyGroups` / `excludeGroups`, chuẩn gọi tên & ghép phòng cùng khu vực (`competency-fallback-bank.ts`, `competency-framework.ts`):** Phòng KHNV không can thiệp lâm sàng trực tiếp (tập trung BHYT, cải tiến lập giấy nghỉ hưởng BHXH, **KSK định kỳ theo Thông tư 25/2026/TT-BYT thay cho TT 32**, điều phối lịch, giám sát chuyên môn); **Tiếp nhận** chỉ làm thủ tục hành chính/đăng ký/điện thoại/chỉ định bác sĩ đối tác/lịch Âm ngữ trị liệu và **ở cách xa Đo sinh hiệu** (không nhìn/gọi trực tiếp); **Đo sinh hiệu** không làm thủ thuật/lấy máu và chỉ ghép lân cận với **Phòng cấp cứu / Đo ECG**; **Phòng cấp cứu** là tình huống bất ngờ/báo động gọi hỗ trợ (không ghép làm phòng chờ khám thường quy); chuyển người bệnh ngoại trú là sang khu CLS (lấy máu, X-quang, siêu âm); gọi chuẩn `"Phòng khám ..."` cho các chuyên khoa (luôn chuẩn hóa `đ → d` tránh `"Phòng khám Đo sinh hiệu"`); ghép 2 phòng cùng cụm khu vực (`inferClinicCluster`): **Da liễu – Mắt – YHCT – TMH – Tâm lý - Tâm thần**, **Nội – Ngoại – Sản - Phụ – Nội thần kinh – Nhi (và CTCH)**, tách riêng **Dị ứng - Miễn dịch** hoạt động độc lập; và **11/11 nhóm vị trí đều phải có `>= 24` câu duy nhất** (0% lặp).
  3. **Kiểm duyệt câu hỏi bằng ghi chú điều chỉnh & Hội đồng Kiểm duyệt 6 Chuyên gia (I-CVI >= 0.83):** Mỗi câu hỏi khi review dùng ô nhập ghi chú truyền thẳng `note` + nội dung câu cũ vào AI Tầng 1 Local (`regenerateSingleQuestionWithAI`); mọi câu AI sinh ra đều đi qua **Hội đồng 6 Chuyên gia độc lập** (`auditAndFilterRealisticQuestions` chạy song song AI Tầng 1 Local `0đ`: 3 chuyên gia lõi **Điều dưỡng trưởng lâu năm + Bác sĩ Phòng KHNV + Chuyên gia MCQ/SJT** và 3 chuyên gia liên ngành **QLCL & An toàn người bệnh IPSG + Tâm lý Giao tiếp Y khoa + Giảng viên Điều dưỡng chuyên khung Patricia Benner**; chỉ thông qua khi đạt **`I-CVI >= 0.83`** — tối thiểu 5/6 chuyên gia chấm 3–4/4 — và cả 3 chuyên gia lõi cùng duyệt).
- **Phạm vi áp dụng:** [Cron / DevOps | Competency Survey | AI Tầng 1 Local | UI/UX Review]

---

### [P0-OPS-06] Ghi Hàng Loạt Google Sheets (Batch Write), Cấm `values.clear` Toàn Bảng & Phút Lẻ GitHub Actions Cron
- **Ngày ghi nhận:** 2026-12-04
- **Sự cố thực tế & Nguyên nhân gốc rễ:**
  1. Gọi `upsertProjectConsentInvite()` từng dòng trong vòng lặp (N nhân sự = `2N` lệnh ghi `values.clear` + `values.update`) làm vượt trần **60 Write requests/phút/user** của Google Sheets API (`HTTP 500 Quota exceeded`). Nguy hiểm hơn, khi chạm trần ngay sau `values.clear` và trước `values.update`, toàn bộ tab `project_consents` bị xóa trắng.
  2. Trên GitHub Actions, khai báo `APP_BASE_URL`/`CRON_SECRET` trong *Environment secrets* khiến workflow không gắn `environment:` không đọc được biến (`Thiếu GitHub Secret`). Ngoài ra, đặt lịch cron đúng phút `:00` trên workflow mới tạo dễ bị nghẽn đầu giờ hoặc bỏ lượt (drop).
- **Quy tắc bắt buộc:**
  1. **Batch Write duy nhất:** Mọi thao tác đồng bộ/cập nhật nhiều dòng trên Google Sheets bắt buộc gom vào bộ nhớ rồi ghi **1 lệnh `values.update` duy nhất** (`bulkUpsertProjectConsentInvites`, `markProjectConsentsInvitedBatch` trong `src/lib/project-consent-store.ts`).
  2. **Cấm `values.clear` toàn bảng trước `values.update`:** Chỉ ghi đè trực tiếp từ `A1`, chỉ `values.clear` phần đuôi thừa nếu số dòng mới thực sự ít hơn số dòng cũ.
  3. **Chống timeout 60s Vercel cho tác vụ gửi email hàng loạt:** Áp dụng ngưỡng an toàn `45s` (`SAFE_EXECUTION_BUDGET_MS`), ghi mốc `invitedAt` theo lô mỗi 10 email và luôn flush trong khối `finally` để không bao giờ gửi trùng khi chạy bù.
  4. **GitHub Actions Cron chuẩn hóa:** Khai báo Secrets tại **Repository secrets**, dùng phút lẻ (`:03`, `:07`, `:47`) tránh nghẽn phút `:00`, và luôn **Redeploy** bản Production trên Vercel sau khi thay đổi `CRON_SECRET`.
- **Phạm vi áp dụng:** [Google Sheets API | Quota & Data Safety | GitHub Actions | Vercel Cron]

---

### [P0-OPS-05] Tự Động Hóa 9 Tác Vụ Cron Trên Vercel Hobby + GitHub Actions
- **Ngày ghi nhận:** 2026-12-03
- **Bối cảnh & Nghiệp vụ:** Khi máy cài Windows Task Scheduler gặp sự cố hoặc tắt nguồn, toàn bộ 9 tác vụ tự động (Email lịch tuần 09:00 CN, Sinh lịch tuần 18:00 CN, Email nghỉ phép 19:00 trừ T6/T7, Email chấm công tháng 08:00 ngày 1, Tập san Điều dưỡng 11:00 ngày 1 & 15, Sinh khảo sát năng lực 16:45 T6, Email nhắc duyệt khảo sát 17:00 T6, Email mời khảo sát 07:00 sáng T7, Thư mời Dự án 12:00 ngày 04/12/2026) bị gián đoạn. Gói Vercel Hobby miễn phí chỉ giới hạn tối đa 2 cron job với sai số ±59 phút.
- **Giải pháp chuẩn hóa:**
  1. Đặt toàn bộ các endpoint bảo mật bằng `CRON_SECRET` (`src/lib/cron-auth.ts`, `maxDuration = 60`) tại `/api/cron/{weekly-schedule-email,generate-week,daily-leave-email,monthly-timesheet,magazine-broadcast,survey-review-email,survey-saturday-invite,project-invite}` và `/api/competency/pregenerate`.
  2. Hẹn giờ chính xác bằng GitHub Actions (`.github/workflows/scheduled-tasks.yml`) quy đổi UTC+7 → UTC, gửi `POST` (tránh redirect 308 của `src/proxy.ts`) kèm `Authorization: Bearer $CRON_SECRET` và tích hợp `workflow_dispatch` (kèm cờ `dryRun`/`force`) để kiểm thử an toàn bất kỳ lúc nào.
  3. Mọi tính toán ngày/thứ/tuần trong cron bắt buộc dùng `getVietnamDateParts`, `getAutoScheduleWeekStart`, `getVietnamTomorrowInfo` (`Asia/Ho_Chi_Minh`) để không bị lệch ngày trên server UTC, và `sendMonthlyTimesheetEmail` bắt buộc gọi `getAppData({ ignoreHorizon: true })`.
  4. Module `cron-auth.ts` dùng chuẩn Web `Request`/`Response` (không import `next/server`) để tương thích 100% với Vitest Node environment; riêng `project-invite` khóa năm 2026 và kiểm tra `invitedAt` để chống gửi trùng tuyệt đối.
- **Phạm vi áp dụng:** [DevOps | Vercel Cron | GitHub Actions | Email Service | Timezone]

---

### [P0-OPS-04] Đồng Bộ Lịch Nhanh Qua Vercel API Khi Môi Trường Local Thiếu Env / Node Modules
- **Ngày ghi nhận:** 2026-11-29
- **Bối cảnh & Nghiệp vụ:** Trong môi trường đa máy (multi-machine) đồng bộ qua OneDrive, thư mục `node_modules` và file `.env.local` thường được cách ly hoặc bị gitignore, khiến máy local phụ không thể chạy trực tiếp các kịch bản Node.js kết nối Google Sheets (`BLOCKED_MISSING_ENV`).
- **Giải pháp chuẩn hóa:**
  1. Tận dụng hạ tầng CI/CD Vercel đã cấu hình đầy đủ biến môi trường Google Sheets sản xuất (`GOOGLE_SHEET_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`).
  2. Tạo endpoint API chuyên trách (`src/app/api/schedule/import-xxxx/route.ts`) chuẩn hóa toàn bộ ca trực và bản ghi phép.
  3. Đẩy lên nhánh `main` qua GitHub, sau khi CI/CD kiểm thử thành công và deploy, gửi request kích hoạt từ xa để cập nhật dữ liệu Google Sheets chính thức ngay lập tức.
- **Phạm vi áp dụng:** [DevOps | Remote Import | Multi-machine Deployment]

---

### [P0-SHEETS-01] Kiến Trúc Cơ Sở Dữ Liệu Google Sheets
- **Bối cảnh:** Toàn bộ dữ liệu nhân sự, lịch nền, lịch tuần, nghỉ phép và phân quyền được lưu trữ trên bảng tính Google Sheets thông qua Google Sheets API (`googleapis`).
- **Nguyên nhân kỹ thuật & rủi ro:**
  1. Google Sheets có giới hạn kích thước (tối đa 10 triệu ô tính) và giới hạn tần suất gọi API (Rate Limits / Quota).
  2. Thứ tự cột trong từng tab phụ thuộc chặt chẽ vào mảng `SHEET_HEADERS` tại `src/lib/constants.ts`. Nếu đổi thứ tự hoặc xóa cột, serializer trong `src/lib/google-sheets.ts` sẽ ghi lệch dữ liệu.
- **Quy tắc bắt buộc:**
  - **KHÔNG** tự ý thay đổi tên tab (`SHEET_NAMES`) hoặc thứ tự các cột (`SHEET_HEADERS`).
  - Mọi thao tác đọc/ghi phải đi qua adapter `src/lib/google-sheets.ts` và tận dụng React Cache + `revalidateTag` để tối ưu số lần gọi API.
  - Luôn duy trì bộ lọc giới hạn lịch sử 180 ngày gần nhất trong `weeklySchedule` để bảng tính không bị phình to gây nghẽn hiệu năng.
  - Đảm bảo cơ chế tự động thử lại (Retry) với exponential backoff khi gặp mã lỗi HTTP `408`, `425`, `429`, `500`, `502`, `503`, `504`.

---

### [P0-TIME-01] Múi Giờ Việt Nam & Quy Tắc Lập Lịch Tuần
- **Bối cảnh:** Lịch trực của điều dưỡng tính theo tuần (bắt đầu từ Thứ Hai) và chia theo ca Sáng / Chiều.
- **Quy tắc bắt buộc:**
  - **Múi giờ:** Mọi so sánh thời gian và kiểm tra ca trực đã qua (`isPastShift`) phải sử dụng múi giờ Việt Nam (`Asia/Ho_Chi_Minh` / `UTC+7`).
  - **Chủ nhật tự động sang tuần mới:** Khi người dùng mở ứng dụng vào ngày Chủ nhật (`getDay() === 0`), hàm `getWeekStartFromInput` phải tự động trỏ tới Thứ Hai của tuần kế tiếp (`getNextWeekStart`) để điều dưỡng xem lịch tuần tới.
  - **Quy tắc ca làm mặc định:**
    - Thứ 2 đến Thứ 6: Bật cả 2 ca `Sáng` và `Chiều`.
    - Thứ 7: Mặc định **chỉ bật ca Sáng**, ca Chiều tắt.
    - Ca tăng ca Thứ 7 có mã vị trí cố định là `SAT_OT` (`SATURDAY_OT_POSITION_ID`).

---

### [P0-UI-01] Ngôn Ngữ Thiết Kế NurseFlow (Teal & Glassmorphism)
- **Bối cảnh:** Xây dựng giao diện ứng dụng điều phối y tế hiện đại, giảm mỏi mắt cho điều phối viên.
- **Quy tắc bắt buộc:**
  - **Bảng màu:** Màu chủ đạo là dải màu Xanh ngọc Teal (`--teal-500: #14b8a6`, `--teal-600: #0d9488`, `--teal-700: #0f766e`), kết hợp điểm nhấn cam/indigo cho trạng thái cảnh báo.
  - **Typography:** Bắt buộc sử dụng biến font `--font-be-vietnam-pro` cho văn bản giao diện và `--font-plex-mono` cho các mã vị trí, mã nhân sự và bảng số liệu.
  - **Hiệu ứng:** Sử dụng class `.glass-card` (`bg-white/70 backdrop-blur-md border border-white/40 shadow-glass`) cho các bảng lịch và thẻ vị trí để đảm bảo chiều sâu thị giác.

---

### [P0-UI-02] Responsive Lịch Nghỉ & Hiển Thị Đầy Đủ Tên Nhân Sự (Omit Staff Code)
- **Ngày ghi nhận:** 2026-11-26
- **Bối cảnh & Nghiệp vụ:** Trên các thiết bị mobile, tablet và desktop có nhiều kích thước màn hình khác nhau, thẻ thành viên nghỉ phép tại tab Lịch thành viên (`/dang-ky-phep?tab=calendar`) trước đây bị cắt cụt tên (`truncate`) và hiển thị kèm mã nhân viên (`DD01`, `DD02`...) gây chật chội và khó nhận diện người nghỉ đối với điều phối viên.
- **Quy tắc bắt buộc:**
  1. **Hiển thị đầy đủ tên:** Bỏ `truncate`, áp dụng `leading-snug break-words` để họ và tên nhân sự hiển thị trọn vẹn trên mọi kích thước màn hình mà không bị dấu 3 chấm (`...`).
  2. **Bỏ qua mã nhân viên:** Không hiển thị mã định danh kỹ thuật (`code`), ưu tiên không gian cho tên đầy đủ, nhãn loại nghỉ phép và ký hiệu ca (`S`, `C`, `CN`).
  3. **Responsive đa thiết bị:** Bố cục dạng lưới thích ứng (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4`), tối ưu thẻ thông tin với đường phân cách thanh mảnh và badge ca trực co giãn linh hoạt.
- **Phạm vi áp dụng:** [Leave Portal | UI/UX Calendar | Responsive Design]

---

### [P0-LEAVE-01] Phân Quyền Thống Kê Phép Toàn Đơn Vị Theo Năm & Bảo Toàn Dữ Liệu Năm
- **Ngày ghi nhận:** 2026-11-26
- **Bối cảnh:** Cổng nghỉ phép (`/dang-ky-phep?tab=stats`) cần cung cấp bảng thống kê toàn bộ nhân sự theo năm cho quản lý (Tiến và Nghĩa).
- **Quy tắc phân quyền:**
  - Nhận diện quản lý qua danh sách email đặc quyền (`privilegedEmails`: `tienmed@gmail.com`, `bstien@pnt.edu.vn`, `nghiadn.pk@pnt.edu.vn`, `admin@nurseflow.local`) hoặc vai trò `admin`, `coordinator`, mã `BS`, `ADMIN`.
  - Quản lý được mặc định hiển thị chế độ xem **"Toàn bộ nhân sự"** kèm tùy chọn chuyển đổi về **"Cá nhân tôi"** và bộ chọn **Năm** (2026, 2025,...). Nhân viên thông thường chỉ xem được số liệu cá nhân của chính mình.
- **Quy tắc bảo toàn dữ liệu năm (Horizon Bypass):**
  - Mọi tác vụ thống kê theo năm bắt buộc gọi `getAppData({ ignoreHorizon: true })` để bỏ qua bộ lọc cắt tỉa 60 ngày mặc định, đảm bảo tính toán đầy đủ và chính xác 100% dữ liệu phép trong cả năm.
- **Quy chuẩn tính phép:**
  - 1 ca sáng/chiều = 0.5 ngày (1 buổi); 1 ca cả ngày = 1.0 ngày (2 buổi).
  - Tự động bỏ qua Thứ Bảy và Chủ Nhật (lịch cuối tuần trực riêng, không trừ quỹ phép năm).

---

### [P0-LEAVE-02] Khử Trùng Lặp Bản Ghi Nghỉ Phép (Leave Deduplication Invariant)
- **Ngày ghi nhận:** 2026-11-26
- **Triệu chứng & Nguyên nhân:** Nhân sự (ví dụ: DD02 ngày 27/11/2026) bị trùng hiển thị 2 thẻ nghỉ phép giống hệt nhau trên lịch, dẫn đến tính sai số người nghỉ ca Chiều (từ 2 người thành 3 người) và kích hoạt nhầm cảnh báo quá tải ảo (`Quá tải (>2/ca)`). Nguyên nhân do bảng Google Sheets có 2 dòng cùng `staffId + date + shift` (một đơn tự động duyệt qua Portal và một đơn nạp từ kịch bản đồng bộ lịch tuần).
- **Cơ chế phòng ngừa & Chuẩn hóa 2 lớp:**
  1. **Lớp Adapter Dữ Liệu (`src/lib/google-sheets.ts`):** Trong hàm `readAppDataFromSheets`, khi nạp `leaveRequests` từ Google Sheets, bắt buộc khử trùng lặp (Deduplicate) theo khóa duy nhất `staffId|date|shift` và loại bỏ dòng rác không có `staffId`/`date`.
  2. **Lớp Giao Diện Lịch Nghỉ (`src/components/leave-portal/portal-leave-calendar.tsx`):** Tại khối tính toán `approvedMemberLeaves`, lọc qua `seenMemberLeaves` theo `staffId|date|shift` trước khi nhóm theo ngày, đảm bảo tuyệt đối không có 2 thẻ cùng 1 nhân sự trong 1 ca làm việc và tính toán chính xác số lượng quá tải ca.
- **Phạm vi áp dụng:** [Leave Portal | Google Sheets Adapter | Schedule Overload Detection]

---

### [P0-LEAVE-03] Gom Ca S+C Thành Ca Cả Ngày (CN) & Chuẩn Hóa Đếm Nhân Sự Duy Nhất
- **Ngày ghi nhận:** 2026-11-26
- **Triệu chứng & Vấn đề:** Khi cùng 1 nhân sự đăng ký nghỉ cả ca Sáng (`morning`) và Chiều (`afternoon`) trong cùng một ngày, giao diện Lịch Nghỉ (`PortalLeaveCalendar`) trước đó tách thành 2 thẻ riêng biệt (`S` và `C`) và đếm số lượng ở header ngày bị cộng dồn thành 2 người (ví dụ: chỉ có 1 nhân sự nhưng báo "2 người").
- **Cơ chế xử lý chuẩn hóa:**
  1. **Gom ca thông minh (Merged Shift Card):**
     - Tại `src/components/leave-portal/portal-leave-calendar.tsx`, khi duyệt danh sách đã khử trùng lặp trong ngày, nhóm theo `staffId`.
     - Nếu một nhân sự có cả `morning` và `afternoon` trong ngày (hoặc đã có `full-day`), gom thành 1 thẻ duy nhất hiển thị ký hiệu ca **`CN` (Cả ngày)** màu tím nổi bật (`shift: "full-day"`).
  2. **Chuẩn hóa đếm số người duy nhất (`uniqueStaffCount`):**
     - Nhãn đếm số lượng người nghỉ trong ngày hiển thị ở tiêu đề ô lịch bắt buộc tính theo kích thước danh sách nhân sự duy nhất (`staffLeavesMap.size`), đảm bảo 1 người đăng ký 2 ca chỉ tính là **1 người**.
  3. **Bảo toàn cảnh báo quá tải định mức:**
     - Hàm kiểm tra quá tải `checkDayOverload` vẫn tiếp nhận toàn bộ các bản ghi ca thô (`rawLeavesForOverload`) để phân tích chính xác xem ca Sáng hay ca Chiều có vượt quá định mức > 2 người nghỉ hay không.
- **Phạm vi áp dụng:** [Leave Portal | UI/UX Calendar | Shift Grouping & Overload Detection]

---

### [P0-LEAVE-04] Miễn Trừ Cơ Số Giới Hạn Nghỉ Phép Cho BS. Trịnh Trung Tiến & Bác Sĩ (code === "BS")
- **Ngày ghi nhận:** 2026-11-26
- **Bối cảnh & Nghiệp vụ:** Cơ số trực phòng khám quy định định mức tối đa 2 người nghỉ phép/buổi và 3 người đi học/buổi đối với điều dưỡng viên. BS. Trịnh Trung Tiến (Ban Giám đốc / Phụ trách phòng khám, `tienmed@gmail.com`, `bstien@pnt.edu.vn`) và các nhân sự có mã chức danh Bác sĩ (`code === "BS"`) không thuộc cơ số điều dưỡng trực.
- **Quy tắc bắt buộc:**
  1. **Nhận diện chuẩn (`isQuotaExemptStaff` trong `src/lib/leave-logic.ts`):** Kiểm tra tên chứa "Trịnh Trung Tiến", email thuộc `EXEMPT_QUOTA_EMAILS`, mã `code === "BS"`, hoặc ghi chú chứa cờ `[MIEN_QUOTA]` / `[EXEMPT_QUOTA]`.
  2. **Không chiếm định mức điều dưỡng:** Khi tính toán số người đã nghỉ trong buổi (`evaluateSlotQuota`), bắt buộc lọc bỏ các ca nghỉ của nhân sự được miễn quota để không đẩy điều dưỡng khác vào tình trạng vượt giới hạn (≥ 2 người/buổi).
  3. **Tự động duyệt đơn Bác sĩ:** Khi chính nhân sự được miễn quota đăng ký, hệ thống luôn gán `isQuotaExceeded = false` và `status = "approved"`, không bao giờ chặn hay bắt giải trình cấp thiết.
  4. **Đồng bộ toàn diện:** Áp dụng đồng thời tại Server Action quản trị (`saveLeaveAction` trong `src/app/actions.ts`) và hàm cảnh báo quá tải đỏ trên Lịch nghỉ phép (`checkDayOverload` trong `src/components/leave-portal/portal-leave-calendar.tsx`).
- **Phạm vi áp dụng:** [Leave Portal | Quota Evaluation | Core Logic | Role-based Exemption]

---

### [P0-LEAVE-05] Nguyên Tắc Tính Ngày Vắng Mặt Toàn Diện & Ca Pending Quá Khứ
- **Ngày ghi nhận:** 2026-11-26 (Phiên bản v1.5.5)
- **Bối cảnh & Nghiệp vụ y tế:**
  1. Ngày làm việc thực tế của nhân sự liên quan trực tiếp đến mọi lý do vắng mặt: Đi học đào tạo (`dihoc`), Nghỉ không lương / Khác (`khac`), và Nghỉ ốm BHXH (`om`) đều là những ngày nhân sự **không đi làm thực tế**.
  2. Trong thực tế vận hành, nhiều ca nghỉ đột xuất hoặc được sự đồng ý miệng từ trước vẫn ở trạng thái `pending` (chưa có người bấm nút duyệt trên phần mềm).
- **Quy tắc bắt buộc:**
  1. **Tự động công nhận ca quá khứ (`isEffectiveApprovedLeave`):** Mọi ca nghỉ có trạng thái `pending` nhưng ngày nghỉ thuộc **quá khứ** (`date < hôm nay` theo giờ Việt Nam) **mặc nhiên được tính như đã duyệt**, không được loại bỏ khỏi số liệu thống kê hay để treo cảnh báo.
  2. **Tách bạch nhưng bao quát:**
     - Luôn cung cấp chỉ số **Tổng ngày vắng mặt thực tế** (Phép năm + Đi học + Nghỉ không lương/Khác + Nghỉ ốm) để đối soát ngày công đi làm thực tế.
     - Cột **Phép năm** chỉ tính trừ vào quỹ phép chuẩn 12 ngày (`reason === "phep"`).
     - Không để xảy ra tình trạng nhân sự vắng mặt nhiều ngày (đi học/không lương) nhưng lại hiển thị trống hoặc `0 ngày` gây hiểu nhầm là đi làm đầy đủ.
  3. **Phạm vi áp dụng:** Toàn bộ bảng thống kê đơn vị, cá nhân, xuất báo cáo Timesheet và logic tính toán ngày công.

---

### [P0-OPS-01] Tác Vụ Lập Lịch Windows & Cụm AI Nội Bộ
- **Bối cảnh:** Ứng dụng tích hợp các tác vụ nền Windows Task Scheduler và cụm AI chuyên dụng của phòng khám.
- **Quy tắc bắt buộc:**
  - **3 Task Windows:**
    1. `Nusres_Daily_Notify` (`07:30` hằng ngày): Chạy `run-notify.bat` thông báo trực sáng.
    2. `Nusres_Daily_Email` (`19:00` hằng ngày trừ T6/T7): Chạy `run-email.bat` gửi email nhân sự nghỉ phép ngày mai.
    3. `Nusres_Generate_Weekly_Schedule` (`18:00` Chủ nhật): Chạy `run-generate-week.bat` tự động sinh lịch tuần mới.
  - **Cụm AI Nội Viện (`https://pnt.badt.vn`):**
    - `qwen3` (`thinking_mode: true`): Chuyên trách tối ưu hóa lịch trực tháng và báo cáo điều hành.
    - `qwen2.5`: Chuyên trách kiểm tra xung đột ca làm và chính sách lao động.
    - `gemma4`: Soạn tin nhắn thông báo thân thiện.

---

### [P0-OPS-02] Mã Hóa UTF-8 & Giao Diện Email Tương Thích Mobile
- **Ngày ghi nhận:** 2026-11-09
- **Bối cảnh & Lỗi:** Email gửi thông báo nghỉ phép tự động bị lỗi font chữ tiếng Việt (Mojibake: `Ã¡`, `á»‰`, `ðŸ“‹`), bảng dữ liệu 4 cột bị co rúm trên giao diện điện thoại.
- **Nguyên nhân gốc rễ:** 
  1. Tệp script `scripts/email-leaves.mjs` bị lưu dưới dạng mã hóa nhầm (Windows-1252 / ANSI) khiến các chuỗi tiếng Việt tĩnh bị biến thành ký tự rác.

---

### [P0-OPS-03] Xử Lý Lỗi Build Vercel Do Tiện Ích Mở Rộng Ngoài (Integration Provisioning Failure)
- **Ngày ghi nhận:** 2026-11-26
- **Bối cảnh & Lỗi:** Vercel báo lỗi `Build Failed` ngay ở giai đoạn khởi tạo: *"One or more integration resources failed to provision for this deployment"* với cảnh báo đỏ ở tiện ích ngoài (ví dụ: `prisma-postgres-red-harbor`), khiến mã nguồn mới đẩy lên không thể tiến hành build hay deploy production.
- **Nguyên nhân gốc rễ:**
  - Dự án thuần túy sử dụng Google Sheets API làm cơ sở dữ liệu. Tiện ích mở rộng ngoài (Prisma / Postgres addon) đã cấu hình trước đó bị hết hạn hoặc lỗi kết nối, dẫn đến Vercel tự động hủy ngang toàn bộ tiến trình nạp tài nguyên trước khi chạy lệnh build Next.js.
- **Quy tắc xử lý:**
  1. Khi gặp lỗi `Provisioning Integrations Failed`: Vào ngay **Settings -> Integrations** trên Vercel Dashboard để ngắt kết nối (`Disconnect / Remove`) các addon không dùng.
  2. Nâng version hoặc bấm `Redeploy` để kích hoạt lại bản build sạch.
- **Phạm vi áp dụng:** [Vercel Deployment | CI/CD | Integrations]
  2. Bảng `<table>` truyền thống bị tràn ngang hoặc co ép các cột trên màn hình điện thoại dưới 400px.
- **Quy tắc phòng ngừa:**
  - Luôn đảm bảo tất cả tệp kịch bản `.mjs` được lưu dưới bảng mã `UTF-8 without BOM`.
  - Mẫu email bắt buộc có `<meta charset="UTF-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1.0">`.
  - Thiết kế danh sách nghỉ phép theo dạng thẻ hàng (Card Item) bo góc, responsive 100% thay vì bảng nhiều cột để đảm bảo trải nghiệm đọc trên mobile mượt mà, không bị co kéo chữ.
- **Phạm vi:** [Windows Tasks | UI Design | Email Notification]

---

### [P0-RULES-01] Quy Chuẩn Điều Phối Vị Trí & Nhân Sự Cố Định
- **Ngày ghi nhận:** 2026-11-10
- **Bối cảnh & Nghiệp vụ:** Điều phối các vị trí then chốt (Tiếp nhận, Hồ sơ thời vụ, Hành chính KHNV).
- **Quy tắc bắt buộc:**
  1. **Tiếp nhận (Sảnh):** *(Đã cập nhật thay thế bởi `[P0-RULES-03]` từ 12/2026: ĐD Thủy rút khỏi nhóm xoay Tiếp nhận; luôn có Lyna hoặc Phúc Anh và đúng 2 người/ca khi chuyên khoa thiếu.)*
     - **Vị trí Tiếp nhận đúng 2 nhân sự/ca** (không bố trí dư 3 người).
     - Hiện thời **xoay đều giữa 3 điều dưỡng: Lyna (DD21), Phúc Anh (DD20), Thủy (DD11)** để đảm bảo công bằng và sẵn sàng thay thế khi 1 người vắng.
     - Khi có ≥ 2 người trong nhóm xoay nghỉ cùng ca mới bổ sung người khác và phát cảnh báo.
  2. **Làm hồ sơ thời vụ (Nhập liệu KSK):** *(Đã cập nhật thay thế bởi `[P0-RULES-03]` từ 12/2026: ĐD Thịnh dừng hoàn toàn vị trí nhập liệu/hỗ trợ hồ sơ KSK.)*
     - **Thịnh (Nguyễn Phú Thịnh - DD10)** chỉ làm công việc hồ sơ theo thời vụ; các tuần tiếp theo vẫn tiếp tục duy trì làm hồ sơ (không điều chuyển sang phòng khám lâm sàng).
  3. **Hành chính KHNV:**
     - **Tú Trang (Đặng Lê Tú Trang - DD01)** CHỈ làm những công việc hành chính tại phòng KHNV (không điều động sang làm hồ sơ KSK hay tiếp nhận).
  4. **Cặp phòng Chăm sóc da (P2.4) & Da liễu (P2.6):**
     - `Phòng Chăm sóc da (P2.4)` đi theo lịch hoạt động của phòng `Da Liễu`.
     - Mặc nhiên phân công cho **Mỹ Nhiên (Đoàn Thị Mỹ Nhiên - DD06)** kiêm cả 2 phòng này khi đi làm; chỉ phân điều dưỡng khác vào 2 phòng này khi Mỹ Nhiên nghỉ phép/vắng trong ca đó.
     - Khi cần người hỗ trợ thay thế Mỹ Nhiên, **Chăm sóc da (P2.4) và Da liễu (P2.6) vẫn phải đi đồng bộ cùng 1 điều dưỡng** trong cùng ca (không tách 2 người khác nhau).
  5. **Siêu âm (P1.6), Cấp cứu (P1.7), ECG (P1.8), Phòng khám Chuyên gia, Thanh Trùng & RHM:**
     - **Siêu âm (P1.6), Cấp cứu (P1.7), Đo ECG (P1.8):** Thường trực tất cả các ngày/buổi phòng khám có làm việc (không tắt theo `schedule-embed`).
     - **Siêu âm (P1.6):** Thường trực mặc nhiên là **Bích Thảo (DD09)**; có thêm **Lyna (DD21)** hỗ trợ khi cần.
     - **Phòng khám Chuyên gia:** Thường trực mặc nhiên là **Kim Hoa (DD03)**.
     - **Thanh Trùng & Phòng khám YHCT (P2.5):** Thường trực mặc nhiên là **ĐD Nhân (Lê Thị Nhân - DD16)** (tránh nhầm Đặng Nhân Nghĩa - DD17); khi ĐD Nhân nghỉ phép hoặc cần thay đổi sẽ có **Điệp (Nguyễn Thị Ngọc Điệp - DD07)** hỗ trợ.
     - **Phòng cấp cứu (P1.7) & Phòng đo ECG (P1.8):** Thường trực mặc nhiên là **Ngọc Hạnh (DD02)**.
     - **Phòng khám CTCH (P1.9), Phòng khám Nội 1 (P.13) & Phòng khám Nội thần kinh (P.13):** Thường trực mặc nhiên là **Nga (Nhữ Thị Phương Nga - DD04)** (do Nội thần kinh dời về cùng phòng khám Nội 1 tại P.13 Trệt cánh P).
     - **Phòng khám Phụ - Sản (P1.12), Phòng khám Ngoại (P1.11) & Phòng khám Nội 2 (P1.10):** Thường trực mặc nhiên là **Vĩnh (Nguyễn Thị Vĩnh - DD05)**.
     - **Thứ tự ưu tiên khi cần người thay thế — Tâm thần kinh - Tâm lý, Mắt (P2.3), Da liễu (P2.6) & TMH (P2.7):**
       - Tâm thần kinh - Tâm lý: **Điệp (DD07) → Thủy (DD11) → Ái Liên (DD12) → Chuyền (DD08)**.
       - Mắt: **Chuyền (DD08) → Thủy (DD11) → Ái Liên (DD12)**.
       - Da liễu & CSD: **Mỹ Nhiên (DD06) → Ái Liên (DD12) → Thủy (DD11)** (đi đồng bộ cả 2 phòng).
       - TMH: **Điệp (DD07) → Ái Liên (DD12) → Thủy (DD11) → Chuyền (DD08)**.
     - **Nhóm phòng ít bệnh (tính 0.5 đơn vị tải kiêm nhiệm):** `Phòng khám Ngoại (P1.11)`, `Phòng khám Chuyên gia`, `Dị ứng - Miễn dịch`, `Nội thần kinh (P.13 dời về cùng phòng Nội 1)`, `Phòng khám Phụ - Sản / Phụ khoa (P1.12)` — ưu tiên ghép kiêm nhiệm cho điều dưỡng lân cận/tải nhẹ thay vì kéo người đang trực phòng đông bệnh.
     - **Phòng khám RHM (KTC):** Bỏ khỏi lịch phân phòng điều dưỡng tự động và email tuần.
  6. **Bảo toàn lịch tuần đã chốt & dự tính mở phòng tuần sau (`schedule-embed`):**
     - Lịch tuần hiện tại đã chốt trên Google Sheets giữ nguyên, tuyệt đối không ghi đè tự động.
     - Khi dự tính lịch tuần sau: nếu `nhansu/schedule-embed` tuần sau có lịch bác sĩ thì áp dụng lịch đó; nếu chưa có lịch bác sĩ thì tự động áp **lịch mở phòng của tuần hiện tại** (`weekStart - 7 ngày`).
- **Phạm vi:** [Schedule Rules | Room Assignment | AI Integration]

---

### [P0-RULES-02] Quy Chuẩn Điều Phối Dự Phòng KHNV & Tích Lũy Kinh Nghiệm Chuyên Môn
- **Ngày ghi nhận:** 2026-11-10
- **Bối cảnh & Nghiệp vụ:**
  1. **Quy chuẩn nhân sự phòng KHNV:**
     - **Thiên Trang** và **ĐD Nghĩa (nghiadn.pk@pnt.edu.vn)** làm việc toàn thời gian tại phòng KHNV.
     - Khi một nhân sự trong ca lâm sàng bị **quá tải (phụ trách $\ge 4$ vị trí trong 1 ca)**: Hệ thống kích hoạt chuỗi điều phối hỗ trợ.
  2. **Chuỗi điều phối hoán chuyển & giải phóng Đo sinh hiệu:**
     - Vị trí **Đo sinh hiệu** theo chuẩn luôn có **2 nhân sự/ca**.
     - **Điều động chi viện từ KHNV:** Ưu tiên **ĐD Nghĩa** (nếu không trùng lịch nghỉ phép hoặc cờ đi học `[DI_HOC]`), trường hợp Nghĩa bận học/phép thì điều động **Thiên Trang**. Nhân sự này sang hỗ trợ trám chỗ tại vị trí Đo sinh hiệu.
     - **Giải phóng nhân sự Đo sinh hiệu:** Trong 2 người đo sinh hiệu, rút người có thâm niên / số giờ làm quen thuộc nhất với vị trí đang quá tải sang phụ trách vị trí quá tải đó.
     - Đảm bảo vị trí Đo sinh hiệu luôn duy trì đủ 2 người và vị trí quá tải được chi viện kịp thời.
  3. **Quy chuẩn tích lũy kinh nghiệm & chuyên môn:**
     - Mỗi ca trực hoàn thành quy đổi thành **4 giờ làm việc chuyên môn**.
     - **Nguyên tắc chia đều khi kiêm nhiệm nhiều vị trí:** Nếu một điều dưỡng phụ trách $n$ vị trí trong cùng 1 ca trực, thì 4 giờ làm việc được chia đều cho $n$ vị trí đó (mỗi vị trí tích lũy $\frac{4}{n}$ giờ kinh nghiệm). Tổng thời gian làm việc thực tế của ca trực luôn bảo toàn đúng 4 giờ.
     - Bảng ma trận tích lũy kinh nghiệm theo lịch sử phân công vị trí (`weeklySchedule`) là cơ sở định lượng để xác định nhân sự "quen thuộc nhất" với từng vị trí công việc khi điều phối chi viện.
- **Phạm vi:** [Schedule Rules | Room Assignment | Workload Reports | AI Integration]

---

### [P0-RULES-03] Phạm Vi & Giới Hạn Của Nội Dung Góp Ý / Điều Chỉnh Lịch Tuần Sau
- **Ngày ghi nhận:** 2026-11-11
- **Bối cảnh & Nghiệp vụ:** Trong email gửi sáng Chủ nhật có nút `[✏️ Góp ý / Điều chỉnh lịch tuần sau →]` trỏ tới `/room-assignment?week=YYYY-MM-DD&openAdjust=1`. Khi người dùng click vào, giao diện sẽ mở cửa sổ đề xuất điều chỉnh thông minh bằng AI.
- **Quy tắc bắt buộc:**
  - **Chỉ phục vụ tham khảo cục bộ:** Nội dung phản hồi/góp ý trong biểu mẫu này CHỈ để AI và người điều phối tham khảo đưa ra các gợi ý hoán đổi ca cho riêng tuần được chỉ định.
  - **Không biến thành kinh nghiệm hay quy tắc chung:** Tuyệt đối KHÔNG đưa nội dung góp ý từ form này vào bảng tính kinh nghiệm giờ làm tích lũy (`calculatePositionExperienceStats` / `experienceLookup`) và KHÔNG tự động biến thành quy tắc bất biến chung (`FIXED_ROOM_STAFF_RULES` / `positionRules`) cho các tuần khác.
- **Phạm vi:** [Schedule Rules | Room Assignment | AI Integration | Email Notification]

---

### [P0-LEAVE-EOFFICE-01] Quy Chuẩn Duyệt Ký Nghỉ Phép Qua E-Office PNT (Không Dùng Bảng Giấy)
- **Ngày ghi nhận:** 2026-11-23
- **Bối cảnh & Nghiệp vụ:** Chuyển đổi số toàn diện quy trình xin nghỉ phép của điều dưỡng/nhân viên tại phòng khám Trường ĐH Y khoa Phạm Ngọc Thạch.
- **Quy tắc bắt buộc:**
  1. **Tuyệt đối không dùng bảng giấy:** Không tiếp nhận và không hướng dẫn nhân sự in/nộp phiếu xin nghỉ bằng giấy.
  2. **Quy trình 2 bước chuẩn hóa:**
     - **Bước 1 (Điều phối tua trực trên NurseFlow):** Nhân sự đăng ký ca nghỉ tại link `/dang-ky-phep` để hệ thống tự động kiểm soát hạn ngạch (≤ 2 người/ca với nghỉ phép thường, ≤ 3 người/ca với đi học), kích hoạt cảnh báo cấp thiết và tự động đề xuất phương án thay thế vị trí.
     - **Bước 2 (Trình ký điện tử trên E-Office PNT):** Sau khi gửi đơn (hoặc sau khi được phê duyệt), người làm đơn bắt buộc phải truy cập hệ thống **E-Office PNT** tại đường dẫn chính thức:
       👉 `https://e-office.pnt.edu.vn/app/create-jobs`
       để tạo phiếu nghỉ theo đúng quy định hành chính của Trường.
  3. **Đồng bộ thông tin toàn hệ thống:** Mọi mẫu email thông báo (`src/lib/email-service.ts`), trang duyệt 1-chạm (`src/app/api/leave/approve/route.ts`), thông báo phản hồi Server Action (`src/app/dang-ky-phep/actions.ts`), banner hướng dẫn form (`flexible-leave-form.tsx`) và quy chế thống kê (`my-leave-stats-view.tsx`) đều phải hiển thị đồng bộ link tạo phiếu E-Office PNT và thông điệp không dùng bảng giấy.
- **Phạm vi:** [Leave Portal | Email Service | Workflow Policy]

---

### [P0-AUTH-01] Phân Quyền Kép (Staff Role & Access Control)
- **Ngày ghi nhận:** 2026-11-25
- **Bối cảnh & Nghiệp vụ:** Hệ thống hỗ trợ đăng nhập qua Google OAuth, lưu quyền trong 2 nguồn: `access_control` và danh sách nhân sự `staff`.
- **Nguyên nhân gốc rễ:**
  - Nếu hàm `resolveRole` trong `src/auth.ts` chỉ kiểm tra `access_control` rồi tự động gán vai trò `viewer`, các tài khoản quản lý được khai báo trong `staff` với `role: "admin"` hoặc `role: "coordinator"` (như `tienmed@gmail.com`) sẽ bị hạ quyền thành `viewer`.
- **Quy tắc bắt buộc:**
  1. Khi phân giải vai trò người dùng trong `src/auth.ts`:
     - Kiểm tra biến môi trường (`AUTHORIZED_ADMIN_EMAILS`, `AUTHORIZED_COORDINATOR_EMAILS`).
     - Kiểm tra bảng `access_control`.
     - Nếu không có trong `access_control`, **BẮT BUỘC** đọc thuộc tính `role` của nhân sự trong bảng `staff` (`staffMember.role || "viewer"`), tuyệt đối không ép cứng về `"viewer"`.
  2. Trong các trang giao diện quản lý (như `dang-ky-phep`): Nhận diện quyền quản lý qua cả `user.role`, `currentStaff.role`, mã chức danh (`BS`, `ADMIN`), và danh sách email đặc quyền (`tienmed@gmail.com`, `nghiadn.pk@pnt.edu.vn`, `bstien@pnt.edu.vn`).
- **Phạm vi:** [Auth | Access Control | Leave Portal]

---

### [P0-LEAVE-APPROVAL-01] Kênh Duyệt Phép Trực Tiếp & Link Token 1-Chạm
- **Ngày ghi nhận:** 2026-11-25
- **Bối cảnh & Nghiệp vụ:** Nhân viên xin nghỉ phép vượt định mức sẽ sinh mã `approveToken` và lưu trạng thái `pending`.
- **Quy tắc bắt buộc:**
  - **Kênh duyệt 1-chạm qua Token (`/api/leave/approve?token=...`):** Luôn là endpoint độc lập, sẵn sàng kích hoạt tức thì mà không phụ thuộc vào giao diện hay trạng thái deploy của trang web. Khi quản lý cần duyệt gấp ca nghỉ pending, có thể sử dụng trực tiếp URL chứa token này.
- **Phạm vi:** [Leave Portal | Approval API | Email Service]

---

### [P0-WEEKLY-SCHEDULE-EMAIL-01] Nút Gửi Email Lịch Tuần Gợi Ý & Dự Phòng Chủ Nhật
- **Ngày ghi nhận:** 2026-11-29
- **Bối cảnh & Nghiệp vụ:** Lịch tuần phân công điều dưỡng được tự động gửi vào sáng Chủ Nhật (08:00) qua Windows Task Scheduler. Tuy nhiên, khi máy trạm tắt/sleep hoặc tác vụ bị gián đoạn, người quản lý không nhận được email tự động.
- **Giải pháp & Quy tắc bắt buộc:**
  1. **Thông tin đầu mối quản lý chuẩn xác:**
     - BS. Tiến: `tienmed@gmail.com`
     - Đặng Nhân Nghĩa: `nghiadn.pk@pnt.edu.vn` (Họ tên chuẩn là Đặng Nhân Nghĩa, không phải Đỗ Nam Nghĩa).
  2. **Quy tắc đọc bảng phân lịch điều dưỡng dạng lưới:**
     - Khi một ô kéo dài qua cả ngày (không có vạch kẻ dọc giữa cột Sáng và Chiều) là ô phân công **CẢ NGÀY** (ví dụ: Chuyên Gia ngày Thứ Tư của Hoa, Siêu âm của Thảo, Da liễu của Nhiên, Ngoại/Sản của Vĩnh...).
     - Phân biệt rõ các vị trí có nhân sự cứng tại quầy (như Lyna & Phúc Anh ở Tiếp nhận) với vị trí tăng cường theo ca.
  3. **Hạ tầng gửi email đa kênh dự phòng:**
     - **Web UI:** Đặt nút `SendWeeklyEmailButton` ngay tại thanh công cụ trang điều phối `/schedule` (kèm xác nhận 1 chạm trước khi gửi).
     - **API Route:** Endpoint `/api/schedule/send-weekly-email` sẵn sàng nhận lệnh từ Web hoặc Script ngoài.
     - **Desktop Shortcut:** File `Gui_Lich_Tuan_Tien_Nghia.bat` ngoài màn hình Desktop để kích hoạt gửi ngay trong 1-click mà không cần mở trình duyệt.
- **Phạm vi:** [Weekly Schedule | Email Service | Desktop Automation | UI Design]

---

### [P0-RULES-03] Cơ Chế 1-Click Thay Thế Vị Trí Phép Đột Xuất & Điều Chỉnh Nhân Sự Tháng 12/2026
- **Ngày ghi nhận:** 2026-11-30
- **Bối cảnh & Nghiệp vụ:**
  1. **Cơ chế 1-Click xác nhận thay thế vị trí:**
     - Khi có đơn nghỉ phép trong tuần (dù tự động duyệt hay quản lý duyệt qua email), hệ thống tự động xác định các vị trí bị khuyết và gán ứng viên thay thế tối ưu nhất (#1, ưu tiên người rảnh ca).
     - Email gửi ĐD Nghĩa hiển thị rõ từng vị trí cùng Người thay thế được chỉ định và nút 1-Click: `⚡ ĐỒNG Ý CÁC VỊ TRÍ THAY THẾ & BÁO NHÂN SỰ` trỏ tới `/api/schedule/substitute-confirm?token=...`.
     - Nhấp link sẽ tự động cập nhật `weeklySchedule` trên Google Sheets (gán nhân sự mới kèm note "Thay thế ĐD [Tên]"), đồng thời gửi email thông báo riêng tới từng nhân sự nhận thêm ca kèm link xem toàn bộ lịch vị trí cá nhân (`/dang-ky-phep?tab=my-schedule`).
  2. **Cơ cấu điều phối nhân sự & tập huấn chuyên môn (Cập nhật 06/12/2026):**
     - **ĐD Thịnh (Nguyễn Phú Thịnh - DD10):** Dừng hoàn toàn vị trí nhập liệu / Hỗ trợ hồ sơ KSK; không xếp KSK đè lên các ca lâm sàng (Cấp cứu, Đo sinh hiệu, Nội 2, Nội TK).
     - **Nhóm Tiếp nhận (Sảnh):**
       - **Luôn có ít nhất ĐD Lyna (DD21) hoặc ĐD Phúc Anh (DD20)** trong mọi ca để đảm bảo vận hành ổn định.
       - **Khi nhân sự phòng khám chuyên khoa thiếu** (có người nghỉ ốm/nghỉ phép), Tiếp nhận **chỉ bố trí đúng 2 người/ca** (không giữ dư 3 người/ca).
       - Khi kèm **ĐD Ngọc Hạnh (DD02)** tập huấn Tiếp nhận trong ngày thiếu người, ưu tiên ghép **1 người cứng (Lyna hoặc Phúc Anh) + Hạnh** (đủ 2 người), giải phóng nhân sự cứng còn lại hỗ trợ lâm sàng/Siêu âm/Đo sinh hiệu.
     - **ĐD Thủy (Đỗ Thị Thu Thủy - DD11):** Rút khỏi nhóm xoay Tiếp nhận; chuyên trách khu vực Tầng trệt cánh trái (tránh kéo lên Lầu 2 trực Mắt khi Chuyền có thể đảm nhận).
     - **ĐD Lyna (Nguyễn Lyna - DD21):** Nòng cốt nhóm Tiếp nhận, đồng thời tập huấn thêm tại phòng Siêu âm (P1.6).
     - **ĐD Bích Thảo (Trần Bích Thảo - DD09):** Thường trực phòng Siêu âm (P1.6), đồng thời tập huấn thêm tại Đo sinh hiệu.
- **Phạm vi áp dụng:** [Schedule Rules | Room Assignment | Substitution Logic | Email Notification]

---

### [TASK-SCHEDULE-01] Lịch Gửi Email Lịch Dự Kiến Tuần Tới
- **Ngày ghi nhận:** 2026-11-30
- **Bối cảnh & Nghiệp vụ:** Lịch kích hoạt tác vụ Windows Task Scheduler `Nusres_Weekly_Schedule_Email` cho email dự kiến tuần tới.
- **Cấu hình chuẩn:**
  - Thời gian kích hoạt: **09:00 sáng Chủ Nhật hàng tuần** (`SUN /st 09:00`).
  - Script cài đặt: `scripts/install-weekly-schedule-email-task.bat`.
  - Script thực thi: `scripts/run-weekly-schedule-email.bat` -> `scripts/email-weekly-schedule.mjs`.
- **Phạm vi:** [Windows Tasks | Email Notification]

---

### [P0-MAGAZINE-01] Quy Chuẩn Cơ Cấu Nội Dung Tập San Điều Dưỡng Từ Kỳ 2 Trở Đi
- **Ngày ghi nhận:** 2026-12-01
- **Bối cảnh & Nghiệp vụ:** Tập san Chuyên ngành Điều dưỡng Ngoại trú (phát hành định kỳ 2 tuần/lần qua `/magazine` và `scripts/email-magazine-broadcast.mjs`) cần cung cấp song song cả kiến thức chuyên môn và kỹ năng mềm để làm phong phú nội dung, nâng cao trải nghiệm người bệnh và hiệu quả làm việc nhóm tại phòng khám.
- **Quy tắc bắt buộc (áp dụng từ Kỳ 2 trở đi):**
  1. **Giữ nguyên 5 chuyên mục cốt lõi** (`policy`, `clinical`, `evidence`, `casestudy`, `qa_survey`) và bảo toàn nguyên vẹn dữ liệu Kỳ 1 (`issue-01-2026`).
  2. **Bắt buộc lồng ghép 3 nhóm nội dung kỹ năng mềm & thực tế** vào **Mục 4 (`casestudy`)** và **Mục 5 (`qa_survey`)**:
     - *Ứng xử, giao tiếp với khách hàng / người bệnh & thân nhân* (ưu tiên mô hình AIDET, xử lý chờ đợi, thắc mắc chi phí/quy trình).
     - *Giao tiếp giữa các đồng nghiệp và phối hợp với các đơn vị/bộ phận khác trong phòng khám* (Tiếp nhận – Lâm sàng – Cận lâm sàng – Dược/Thu ngân, ưu tiên chuẩn SBAR & xác nhận hai chiều).
     - *Xử lý các tình huống lâm sàng hay gặp hằng ngày* tại phòng khám ngoại trú.
  3. **Trình bày trực quan dễ áp dụng:** Các bài viết kỹ năng mềm / giao tiếp sử dụng nhãn nổi bật (`Kỹ năng mềm / Giao tiếp`, `Phối hợp Liên đơn vị`, `Tình huống hay gặp`) và ưu tiên điền trường `communicationScripts` (bối cảnh, câu nên tránh, mẫu câu/kịch bản gợi ý, lưu ý thực hành) để hiển thị nổi bật trên cả Email HTML và trang Web.
- **Phạm vi áp dụng:** [Nursing Magazine | Editorial Policy | Soft Skills & Clinical Scenarios]

---

## 📝 Mẫu Ghi Nhận Bài Học Mới (Template)

```markdown
### [TAG-ID] <Tiêu đề bài học ngắn gọn>
- **Ngày ghi nhận:** YYYY-MM-DD
- **Bối cảnh & Lỗi:** <Mô tả ngắn gọn vấn đề gặp phải>
- **Nguyên nhân gốc rễ:** <Lý do kỹ thuật cốt lõi>
- **Quy tắc phòng ngừa:** <Chỉ dẫn hành động bắt buộc cho các lần sau>
- **Phạm vi:** [Google Sheets | Date & Time | UI Design | Windows Tasks | AI Integration]
```
