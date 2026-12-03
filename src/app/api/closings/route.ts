import { withHandler } from '@/lib/api/withHandler';
import { createClosing, getClosing } from '@/lib/repository/closing';
import { closingQuerySchema, createClosingSchema } from '@/service/closing/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = withHandler({ query: closingQuerySchema }, (ctx, { query }) =>
  getClosing(ctx.householdId, query.period));

/** 남은 돈을 자산에 넣거나(SAVED) 넘긴다(SKIPPED). 기간마다 한 번만 정리할 수 있다. */
export const POST = withHandler({ body: createClosingSchema }, (ctx, { body }) =>
  createClosing({ householdId: ctx.householdId, userId: ctx.userId, memberId: ctx.memberId }, body));
