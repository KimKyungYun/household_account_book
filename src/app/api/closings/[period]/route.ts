import { withHandler } from '@/lib/api/withHandler';
import { deleteClosing } from '@/lib/repository/closing';
import { closingParamsSchema } from '@/service/closing/schema';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 정리를 되돌린다. 자산에 넣은 '옮긴 돈' 거래도 함께 지운다. */
export const DELETE = withHandler({ params: closingParamsSchema }, (ctx, { params }) =>
  deleteClosing(ctx.householdId, params.period));
