import { prisma } from '@/lib/prisma';
import { getStartDay } from '@/lib/repository/period';
import { shiftYearMonth } from '@/utils/ts/formatDate';
import { periodKeyOf, periodKeysBetween, periodRange } from '@/utils/ts/period';
import type { PeriodRange } from '@/utils/ts/period';
import type { CategoryShareDto, DailyTotalDto, MemberStatDto, MonthlyPointDto, OverviewDto } from '@/service/stats/type';

/**
 * 집계는 전부 그때그때 계산한다. 2인 가구는 10년이면 3만 행 수준이라
 * GROUP BY 가 한 자릿수 ms 다 — 월 마감 스냅샷 테이블을 둘 이유가 없다.
 * (정산 확정만 예외다. 그건 성능이 아니라 '합의한 사실 동결'이 목적이다)
 */
async function totalsOf(householdId: string, { from, toExclusive }: PeriodRange) {
  const grouped = await prisma.transaction.groupBy({
    by: ['type'],
    where: { householdId, date: { gte: new Date(from), lt: new Date(toExclusive) } },
    _sum: { amount: true },
  });

  const sumOf = (type: 'INCOME' | 'EXPENSE') => grouped.find((row) => row.type === type)?._sum.amount ?? 0;
  const income = sumOf('INCOME');
  const expense = sumOf('EXPENSE');

  return { income, expense, net: income - expense };
}

/**
 * 기간 안에서 수입·지출 밖으로 나간 돈 — 자산으로 옮긴 돈과 대출 원금 상환.
 * 둘 다 옮긴 돈(TRANSFER)이라 쓴 돈에는 들어가지 않지만, 통장에서 실제로 빠져나간다.
 */
async function outflowsOf(householdId: string, { from, toExclusive }: PeriodRange) {
  const date = { gte: new Date(from), lt: new Date(toExclusive) };
  const [saved, loanPrincipal] = await Promise.all([
    prisma.transaction.aggregate({
      where: { householdId, type: 'TRANSFER', assetId: { not: null }, date },
      _sum: { amount: true },
    }),
    prisma.transaction.aggregate({
      where: { householdId, type: 'TRANSFER', loanId: { not: null }, date },
      _sum: { amount: true },
    }),
  ]);

  return { saved: saved._sum.amount ?? 0, loanPrincipal: loanPrincipal._sum.amount ?? 0 };
}

export async function getOverview(householdId: string, yearMonth: string): Promise<OverviewDto> {
  const startDay = await getStartDay(householdId);
  const range = periodRange(yearMonth, startDay);
  const [current, prev, outflows] = await Promise.all([
    totalsOf(householdId, range),
    totalsOf(householdId, periodRange(shiftYearMonth(yearMonth, -1), startDay)),
    outflowsOf(householdId, range),
  ]);

  return {
    yearMonth,
    ...current,
    ...outflows,
    // 자산으로 옮긴 돈까지 남은 돈에 두면, 그 돈을 다시 자산에 넣을 때 두 번 쌓인다.
    left: current.net - outflows.saved - outflows.loanPrincipal,
    prev,
    // 전월이 0원이면 증감률을 낼 수 없다. 화면에서 Infinity 를 만들지 않게 서버가 null 로 정한다.
    expenseDeltaRate: prev.expense === 0 ? null : (current.expense - prev.expense) / prev.expense,
  };
}

export async function getMonthlyTrend(householdId: string, from: string, to: string): Promise<MonthlyPointDto[]> {
  const startDay = await getStartDay(householdId);
  const months = periodKeysBetween(from, to);
  const start = periodRange(from, startDay).from;
  const end = periodRange(to, startDay).toExclusive;

  const rows = await prisma.transaction.findMany({
    where: { householdId, type: { in: ['INCOME', 'EXPENSE'] }, date: { gte: new Date(start), lt: new Date(end) } },
    select: { date: true, type: true, amount: true },
  });

  return months.map((yearMonth) => {
    const mine = rows.filter((row) => periodKeyOf(row.date.toISOString().slice(0, 10), startDay) === yearMonth);
    const income = mine.filter((row) => row.type === 'INCOME').reduce((sum, row) => sum + row.amount, 0);
    const expense = mine.filter((row) => row.type === 'EXPENSE').reduce((sum, row) => sum + row.amount, 0);

    return { yearMonth, income, expense, net: income - expense };
  });
}

export async function getCategoryShares(
  householdId: string,
  yearMonth: string,
  level: number,
  limit: number,
  type: 'EXPENSE' | 'INCOME' = 'EXPENSE',
): Promise<CategoryShareDto[]> {
  const startDay = await getStartDay(householdId);
  const current = periodRange(yearMonth, startDay);
  const previous = periodRange(shiftYearMonth(yearMonth, -1), startDay);

  const [rows, categories] = await Promise.all([
    prisma.transaction.findMany({
      where: {
        householdId,
        type,
        date: { gte: new Date(previous.from), lt: new Date(current.toExclusive) },
      },
      select: { date: true, amount: true, categoryId: true },
    }),
    prisma.category.findMany({
      where: { householdId, kind: type },
      select: { id: true, name: true, colorHex: true, icon: true, level: true, parentId: true },
    }),
  ]);

  const byId = new Map(categories.map((category) => [category.id, category]));
  // 대분류 비중을 볼 때는 소분류 지출을 부모로 올려 센다.
  const bucketOf = (categoryId: string | null) => {
    if (!categoryId) return null;
    const category = byId.get(categoryId);
    if (!category) return null;
    if (level === 2) return category.level === 2 ? category.id : null;

    return category.level === 1 ? category.id : category.parentId;
  };

  const sums = new Map<string, { amount: number; prevAmount: number }>();
  for (const row of rows) {
    const bucket = bucketOf(row.categoryId);
    if (!bucket) continue;

    const isCurrent = row.date.toISOString().slice(0, 10) >= current.from;
    const entry = sums.get(bucket) ?? { amount: 0, prevAmount: 0 };
    if (isCurrent) entry.amount += row.amount;
    else entry.prevAmount += row.amount;
    sums.set(bucket, entry);
  }

  const total = [...sums.values()].reduce((sum, entry) => sum + entry.amount, 0);

  return [...sums.entries()]
    .map(([categoryId, entry]) => {
      const category = byId.get(categoryId);
      const parent = category?.parentId ? byId.get(category.parentId) : undefined;

      return {
        categoryId,
        name: category?.name ?? '분류 없음',
        colorHex: category?.colorHex ?? null,
        icon: category?.icon ?? null,
        parentName: parent?.name ?? null,
        parentIcon: parent?.icon ?? null,
        amount: entry.amount,
        share: total === 0 ? 0 : entry.amount / total,
        prevAmount: entry.prevAmount,
      };
    })
    .filter((row) => row.amount !== 0)
    .sort((a, b) => b.amount - a.amount)
    .slice(0, limit);
}

export async function getMemberStats(householdId: string, yearMonth: string): Promise<MemberStatDto[]> {
  const { from, toExclusive } = periodRange(yearMonth, await getStartDay(householdId));

  const [members, rows] = await Promise.all([
    prisma.householdMember.findMany({
      where: { householdId },
      orderBy: { slot: 'asc' },
      select: { id: true, displayName: true, colorHex: true },
    }),
    prisma.transaction.findMany({
      where: { householdId, date: { gte: new Date(from), lt: new Date(toExclusive) } },
      select: { memberId: true, type: true, amount: true, splitMode: true },
    }),
  ]);

  return members.map((member) => {
    const mine = rows.filter((row) => row.memberId === member.id);
    const expenses = mine.filter((row) => row.type === 'EXPENSE');

    return {
      memberId: member.id,
      displayName: member.displayName,
      colorHex: member.colorHex,
      paidIncome: mine.filter((row) => row.type === 'INCOME').reduce((sum, row) => sum + row.amount, 0),
      paidExpense: expenses.reduce((sum, row) => sum + row.amount, 0),
      sharedPaid: expenses.filter((row) => row.splitMode !== 'PERSONAL').reduce((sum, row) => sum + row.amount, 0),
      personalPaid: expenses.filter((row) => row.splitMode === 'PERSONAL').reduce((sum, row) => sum + row.amount, 0),
    };
  });
}

/**
 * 그 기간의 날짜별 수입·지출.
 *
 * 달력이 칸마다 숫자를 적으려면 하루치씩 서른 번 묻는 대신 한 번에 받아야 한다.
 * 거래가 없는 날은 결과에 들어가지 않는다 — 화면이 0 으로 채운다.
 */
export async function getDailyTotals(householdId: string, yearMonth: string): Promise<DailyTotalDto[]> {
  const { from, toExclusive } = periodRange(yearMonth, await getStartDay(householdId));

  const rows = await prisma.transaction.groupBy({
    by: ['date', 'type'],
    where: { householdId, date: { gte: new Date(from), lt: new Date(toExclusive) } },
    _sum: { amount: true },
    _count: { _all: true },
  });

  const byDate = new Map<string, DailyTotalDto>();
  for (const row of rows) {
    const date = row.date.toISOString().slice(0, 10);
    const hit = byDate.get(date) ?? { date, income: 0, expense: 0, transfer: 0, count: 0 };
    const amount = row._sum.amount ?? 0;

    if (row.type === 'INCOME') hit.income += amount;
    else if (row.type === 'EXPENSE') hit.expense += amount;
    else hit.transfer += amount;

    hit.count += row._count._all;
    byDate.set(date, hit);
  }

  return [...byDate.values()].sort((a, b) => a.date.localeCompare(b.date));
}
