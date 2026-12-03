import { withHandler } from '@/lib/api/withHandler';
import { getClosingReminder } from '@/lib/repository/closing';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 마감 알림을 띄울 기간. 없으면 null. */
export const GET = withHandler({}, (ctx) => getClosingReminder(ctx.householdId));
