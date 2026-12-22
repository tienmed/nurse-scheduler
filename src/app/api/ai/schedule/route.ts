import { NextResponse } from 'next/server';
import { optimizeMonthlyScheduleWithAI, validateWeeklyScheduleWithAI, getPersonalAISummary, getMonthlyExecutiveSummaryWithAI } from '@/lib/ai-bridge';
import { canEdit, getUserContext, isExternalOnlyEmail } from '@/lib/session';

export async function POST(request: Request) {
    try {
        const { authEnabled, user } = await getUserContext({ required: false, allowExternalOnly: true });
        if (authEnabled && !user) {
            return NextResponse.json({ error: 'Vui lòng đăng nhập để sử dụng Trợ lý AI.' }, { status: 401 });
        }
        if (authEnabled && user && (await isExternalOnlyEmail(user.email))) {
            return NextResponse.json({ error: 'Bạn không có quyền truy cập chức năng nội bộ.' }, { status: 403 });
        }

        const body = await request.json();
        const { action, data } = body;

        if (authEnabled && user && action !== 'notify' && !canEdit(user.role)) {
            return NextResponse.json({ error: 'Chỉ quản trị viên hoặc điều phối viên mới có quyền thực hiện thao tác này.' }, { status: 403 });
        }

        let result;
        switch (action) {
            case 'optimize':
                const month = data?.month ? new Date(data.month) : new Date();
                result = await optimizeMonthlyScheduleWithAI(month);
                break;
            case 'validate':
                if (!data?.weekStart) return NextResponse.json({ error: 'Thiếu weekStart' }, { status: 400 });
                result = await validateWeeklyScheduleWithAI(data.weekStart);
                break;
            case 'notify':
                if (!data?.staffId) return NextResponse.json({ error: 'Thiếu staffId' }, { status: 400 });
                result = await getPersonalAISummary(data.staffId);
                break;
            case 'report':
                if (!data?.month) return NextResponse.json({ error: 'Thiếu month' }, { status: 400 });
                result = await getMonthlyExecutiveSummaryWithAI(data.month);
                break;
            default:
                return NextResponse.json({ error: 'Action không hợp lệ' }, { status: 400 });
        }

        return NextResponse.json({ result });
    } catch (error: any) {
        console.error('AI Route Error:', error);
        return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
    }
}
