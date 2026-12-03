import { z } from 'zod';

const periodKey = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, '기간은 YYYY-MM 형식이어야 해요.');

export const closingQuerySchema = z.object({ period: periodKey });

export const closingParamsSchema = z.object({ period: periodKey });

export const createClosingSchema = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('SAVED'),
    periodKey,
    assetId: z.string().min(1, '넣을 자산을 선택해 주세요.'),
    amount: z.number().int().positive('1원 이상 입력해 주세요.').max(2_000_000_000),
  }),
  z.object({
    status: z.literal('SKIPPED'),
    periodKey,
  }),
]);
export type CreateClosingInput = z.infer<typeof createClosingSchema>;
