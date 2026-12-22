import { NextResponse } from "next/server";
import { getAllMagazineIssues, getMagazineIssueById, saveMagazineIssue, createEmptyIssueTemplate } from "@/lib/magazine-data";
import { checkCompetencyManagerAccess } from "@/lib/session";
import type { MagazineIssue } from "@/lib/magazine-types";

export async function GET(request: Request) {
  try {
    const { allowed: canManage } = await checkCompetencyManagerAccess();
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    const action = searchParams.get("action");

    if (action === "template") {
      if (!canManage) {
        return NextResponse.json({ success: false, error: "Chỉ biên tập viên/quản lý mới được tạo mẫu số mới." }, { status: 403 });
      }
      const issues = getAllMagazineIssues();
      const nextNumber = issues.length > 0 ? Math.max(...issues.map((i) => i.issueNumber)) + 1 : 1;
      const template = createEmptyIssueTemplate(nextNumber);
      return NextResponse.json({ success: true, template });
    }

    if (id) {
      const issue = getMagazineIssueById(id);
      if (!issue || (!canManage && issue.status !== "published")) {
        return NextResponse.json({ success: false, error: "Không tìm thấy số tạp chí" }, { status: 404 });
      }
      return NextResponse.json({ success: true, issue });
    }

    const issues = getAllMagazineIssues();
    const visibleIssues = canManage ? issues : issues.filter((i) => i.status === "published");
    return NextResponse.json({ success: true, issues: visibleIssues });
  } catch (error: any) {
    console.error("❌ [API Magazine Issues GET]", error);
    return NextResponse.json({ success: false, error: error?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { allowed } = await checkCompetencyManagerAccess();
    if (!allowed) {
      return NextResponse.json(
        { success: false, error: "Chỉ quản trị viên hoặc điều phối viên mới được lưu số tạp chí." },
        { status: 403 },
      );
    }

    const body = await request.json();
    const issue = body?.issue as MagazineIssue;

    if (!issue || !issue.id || !issue.title) {
      return NextResponse.json({ success: false, error: "Dữ liệu số tạp chí không hợp lệ" }, { status: 400 });
    }

    const result = saveMagazineIssue(issue);
    if (!result.success) {
      return NextResponse.json({ success: false, error: "Không thể lưu số tạp chí" }, { status: 500 });
    }

    return NextResponse.json({ success: true, issue: result.issue });
  } catch (error: any) {
    console.error("❌ [API Magazine Issues POST]", error);
    return NextResponse.json({ success: false, error: error?.message || "Lỗi máy chủ" }, { status: 500 });
  }
}
