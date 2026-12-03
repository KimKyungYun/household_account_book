import { prisma } from '@/lib/prisma';
import { DEFAULT_START_DAY, periodRange } from '@/utils/ts/period';
import type { PeriodRange } from '@/utils/ts/period';

/** 가구의 월급일. 세션에 싣지 않는다 — 설정에서 바꾸면 바로 반영돼야 한다. */
export async function getStartDay(householdId: string): Promise<number> {
  const household = await prisma.household.findUnique({
    where: { id: householdId },
    select: { fiscalStartDay: true },
  });

  return household?.fiscalStartDay ?? DEFAULT_START_DAY;
}

/** 가구의 월급일로 계산한 기간 범위. */
export async function periodRangeOf(householdId: string, key: string): Promise<PeriodRange> {
  return periodRange(key, await getStartDay(householdId));
}
