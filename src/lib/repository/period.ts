import { prisma } from '@/lib/prisma';
import { currentYearMonth, monthEnd } from '@/utils/ts/formatDate';
import { currentPeriodKey, DEFAULT_START_DAY, periodEnd, periodRange } from '@/utils/ts/period';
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

/**
 * 반복 거래·대출 상환을 미리 만들어 두는 상한.
 *
 * 이번 달 말일과 이번 기간 마지막 날 중 늦은 날이다. 기간이 달을 넘기면(25일~다음 달 24일)
 * 달력 월 기준으로는 다음 달 몫이 비어 기간 합계에서 예정 거래가 빠진다.
 */
export function autoEntryUntil(startDay: number): string {
  const byMonth = monthEnd(currentYearMonth());
  const byPeriod = periodEnd(currentPeriodKey(startDay), startDay);

  return byPeriod > byMonth ? byPeriod : byMonth;
}
