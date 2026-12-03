import dayjs from 'dayjs';
import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { badRequest, conflict, notFound } from '@/lib/api/httpError';
import { assertAssetUsable, defaultTransferCategoryId } from '@/lib/repository/asset';
import { getStartDay } from '@/lib/repository/period';
import { getOverview } from '@/lib/repository/stats';
import { shiftYearMonth, todayInSeoul } from '@/utils/ts/formatDate';
import { currentPeriodKey, formatPeriodLabel, periodEnd, periodRange } from '@/utils/ts/period';
import type { CreateClosingInput } from '@/service/closing/schema';
import type { ClosingDto, ClosingReminderDto } from '@/service/closing/type';

/** 기간이 끝나기 며칠 전부터 알릴지. 3이면 마지막 3일(끝나기 2일 전 ~ 마지막 날)이다. */
const REMIND_DAYS_BEFORE_END = 3;

function toDateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

/**
 * 정리 화면 한 기간. 금액은 대시보드 요약과 같은 함수로 계산한다 —
 * 두 화면이 따로 계산하면 같은 기간의 남은 돈이 다르게 표시된다.
 */
export async function getClosing(householdId: string, periodKey: string): Promise<ClosingDto> {
  const [startDay, overview, closing] = await Promise.all([
    getStartDay(householdId),
    getOverview(householdId, periodKey),
    prisma.periodClosing.findUnique({
      where: { householdId_periodKey: { householdId, periodKey } },
      select: {
        status: true,
        leftAmount: true,
        createdAt: true,
        transaction: { select: { amount: true, asset: { select: { name: true } } } },
      },
    }),
  ]);

  const to = periodEnd(periodKey, startDay);

  return {
    periodKey,
    from: periodRange(periodKey, startDay).from,
    to,
    isEnded: todayInSeoul() > to,
    income: overview.income,
    expense: overview.expense,
    saved: overview.saved,
    loanPrincipal: overview.loanPrincipal,
    left: overview.left,
    result: closing && {
      status: closing.status,
      leftAmount: closing.leftAmount,
      savedAmount: closing.transaction?.amount ?? null,
      assetName: closing.transaction?.asset?.name ?? null,
      closedAt: closing.createdAt.toISOString(),
    },
  };
}

/**
 * 마감 알림을 띄울 기간.
 *
 *  - 끝났는데 정리하지 않은 직전 기간을 먼저 알린다.
 *  - 이번 기간은 마지막 3일부터 알린다.
 *  - 그보다 오래된 기간은 알리지 않는다. 정리 화면에서 직접 정리한다.
 *  - 번 돈·쓴 돈이 하나도 없는 기간(가입 전 기간 등)은 건너뛴다.
 */
export async function getClosingReminder(householdId: string): Promise<ClosingReminderDto | null> {
  const startDay = await getStartDay(householdId);
  const current = currentPeriodKey(startDay);
  const previous = shiftYearMonth(current, -1);

  const closed = await prisma.periodClosing.findMany({
    where: { householdId, periodKey: { in: [current, previous] } },
    select: { periodKey: true },
  });
  const closedKeys = new Set(closed.map((row) => row.periodKey));

  const daysLeft = dayjs(periodEnd(current, startDay)).diff(dayjs(todayInSeoul()), 'day');
  const candidates = [
    { periodKey: previous, isEnded: true, isDue: true },
    { periodKey: current, isEnded: false, isDue: daysLeft < REMIND_DAYS_BEFORE_END },
  ].filter((candidate) => candidate.isDue && !closedKeys.has(candidate.periodKey));

  for (const candidate of candidates) {
    const overview = await getOverview(householdId, candidate.periodKey);
    if (overview.income === 0 && overview.expense === 0) continue;

    return { periodKey: candidate.periodKey, left: overview.left, isEnded: candidate.isEnded };
  }

  return null;
}

/**
 * 기간을 정리한다.
 *
 * 자산에 넣으면 기간 마지막 날짜로 '옮긴 돈' 거래를 만든다. 거래가 기간 안에 있어야
 * 그 기간의 남은 돈에서 빠져, 넣은 만큼 남은 돈이 줄어든다.
 */
export async function createClosing(
  ctx: { householdId: string; userId: string; memberId: string },
  input: CreateClosingInput,
) {
  const startDay = await getStartDay(ctx.householdId);
  if (input.periodKey > currentPeriodKey(startDay)) throw badRequest('아직 시작하지 않은 기간이에요.');

  const existing = await prisma.periodClosing.findUnique({
    where: { householdId_periodKey: { householdId: ctx.householdId, periodKey: input.periodKey } },
    select: { id: true },
  });
  if (existing) throw conflict('이미 정리한 기간이에요.');

  const overview = await getOverview(ctx.householdId, input.periodKey);
  const base = {
    householdId: ctx.householdId,
    periodKey: input.periodKey,
    leftAmount: overview.left,
    memberId: ctx.memberId,
  };

  try {
    if (input.status === 'SKIPPED') {
      await prisma.periodClosing.create({ data: { ...base, status: 'SKIPPED' } });

      return { periodKey: input.periodKey };
    }

    const [, categoryId] = await Promise.all([
      assertAssetUsable(ctx.householdId, input.assetId),
      defaultTransferCategoryId(ctx.householdId),
    ]);

    await prisma.$transaction(async (tx) => {
      const transaction = await tx.transaction.create({
        data: {
          householdId: ctx.householdId,
          memberId: ctx.memberId,
          type: 'TRANSFER',
          date: toDateOnly(periodEnd(input.periodKey, startDay)),
          amount: input.amount,
          categoryId,
          // 이체는 분담 대상이 아니다 (DB CHECK 와 같은 규칙).
          splitMode: 'PERSONAL',
          assetId: input.assetId,
          memo: `${formatPeriodLabel(input.periodKey, startDay)} 남은 돈`,
          createdById: ctx.userId,
        },
        select: { id: true },
      });
      await tx.periodClosing.create({ data: { ...base, status: 'SAVED', transactionId: transaction.id } });
    });
  } catch (error) {
    // 두 사람이 같은 기간을 동시에 정리하면 (householdId, periodKey) 유니크가 막는다.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw conflict('이미 정리한 기간이에요.');
    }
    throw error;
  }

  return { periodKey: input.periodKey };
}

/** 정리를 되돌린다. 자산에 넣은 거래를 지우면 마감 기록은 FK CASCADE 로 함께 지워진다. */
export async function deleteClosing(householdId: string, periodKey: string) {
  const closing = await prisma.periodClosing.findUnique({
    where: { householdId_periodKey: { householdId, periodKey } },
    select: { id: true, transactionId: true },
  });
  if (!closing) throw notFound('정리한 기록이 없어요.');

  if (closing.transactionId) {
    await prisma.transaction.delete({ where: { id: closing.transactionId } });
  } else {
    await prisma.periodClosing.delete({ where: { id: closing.id } });
  }

  return { periodKey };
}
