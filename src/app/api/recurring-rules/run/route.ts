import { withHandler } from '@/lib/api/withHandler';
import { autoEntryUntil, getStartDay } from '@/lib/repository/period';
import { backfillRecurring } from '@/lib/repository/recurring';
import { runRecurringSchema } from '@/service/recurring/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 설정 화면의 '지금 생성' 버튼. 앱 진입 시 백필과 같은 함수를 쓴다 — 이번 기간 끝까지 채운다. */
export const POST = withHandler({ body: runRecurringSchema }, async (ctx, { body }) =>
  backfillRecurring(
    { householdId: ctx.householdId, userId: ctx.userId },
    body.until ?? autoEntryUntil(await getStartDay(ctx.householdId)),
  ));
