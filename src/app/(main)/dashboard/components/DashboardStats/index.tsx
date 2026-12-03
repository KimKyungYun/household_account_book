'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import CountUpAmount from '@/components/common/CountUpAmount';
import Reveal from '@/components/common/Reveal';
import Skeleton from '@/components/common/Skeleton';
import { usePeriod } from '@/hooks/usePeriod';
import { QUERY_KEY } from '@/interface/key/queryKey';
import { getCategoryShares, getOverview } from '@/service/stats';
import { closingPath, transactionsPath } from '@/routes/paths';
import { formatMoneyCompact } from '@/utils/ts/formatMoney';
import { categoryParamsOf } from '../../utils/categoryParams';
import MoneyBox from '../MoneyBox';
import styles from './DashboardStats.module.scss';

const DESCRIPTION = '이번 기간에 예정된 거래까지 계산한 금액이에요';

/** 지난 기간 대비 지출 — 줄었으면 칭찬, 늘었으면 담백하게. */
function deltaText(rate: number | null): string | null {
  if (rate === null) return null;

  const percent = Math.round(Math.abs(rate) * 100);
  if (percent === 0) return '지난 기간과 비슷하게 썼어요';

  return rate < 0 ? `지난 기간보다 ${percent}% 덜 썼어요` : `지난 기간보다 ${percent}% 더 썼어요`;
}

/** 남은 돈에서 뺀 옮긴 돈. 없으면 null — 남은 돈이 번 돈 − 쓴 돈과 같다. */
function outflowText(saved: number, loanPrincipal: number): string | null {
  const parts = [
    saved !== 0 ? `자산으로 옮긴 돈 ${formatMoneyCompact(saved)}원` : null,
    loanPrincipal !== 0 ? `대출 원금 ${formatMoneyCompact(loanPrincipal)}원` : null,
  ].filter(Boolean);

  return parts.length > 0 ? `${parts.join(' · ')} 제외` : null;
}

export default function DashboardStats() {
  const period = usePeriod();
  const yearMonth = period.currentKey;
  const title = period.labelOf(yearMonth);

  const { data, isPending } = useQuery({
    queryKey: QUERY_KEY.STATS.OVERVIEW(yearMonth),
    queryFn: () => getOverview(yearMonth),
    enabled: period.isReady,
  });

  const expenseParams = categoryParamsOf(yearMonth, 'EXPENSE');
  const incomeParams = categoryParamsOf(yearMonth, 'INCOME');
  const expenseRows = useQuery({
    queryKey: QUERY_KEY.STATS.CATEGORIES(expenseParams),
    queryFn: () => getCategoryShares(expenseParams),
    enabled: period.isReady,
  });
  const incomeRows = useQuery({
    queryKey: QUERY_KEY.STATS.CATEGORIES(incomeParams),
    queryFn: () => getCategoryShares(incomeParams),
    enabled: period.isReady,
  });

  if (isPending) {
    return (
      <Card
        tone="feature"
        title={period.isReady ? title : ''}
        icon="💰"
        description={DESCRIPTION}
      >
        {/* 남은 돈 · 번 돈/쓴 돈 두 상자 — 실제 배치를 그대로 따른다. */}
        <div
          className={styles.dashboardstats}
          role="status"
          aria-label="불러오는 중"
        >
          <div className={styles.dashboardstats__hero}>
            <Skeleton
              width={56}
              height={14}
            />
            <Skeleton
              width={220}
              height={44}
            />
          </div>
          <div className={styles.dashboardstats__boxes}>
            <Skeleton height={180} />
            <Skeleton height={180} />
          </div>
        </div>
      </Card>
    );
  }

  const income = data?.income ?? 0;
  const expense = data?.expense ?? 0;
  const left = data?.left ?? 0;
  const outflow = outflowText(data?.saved ?? 0, data?.loanPrincipal ?? 0);
  const delta = deltaText(data?.expenseDeltaRate ?? null);

  return (
    <Card
      tone="feature"
      title={title}
      icon="💰"
      description={DESCRIPTION}
      action={
        <Link href={closingPath(yearMonth)}>
          <Button
            size="sm"
            variant="ghost"
          >
            남은 돈 정리
          </Button>
        </Link>
      }
    >
      <Reveal className={styles.dashboardstats}>
        {/* 이 기간의 결론. 번 돈에서 쓴 돈과 자산·대출로 옮긴 돈을 뺀 금액이다. */}
        <p className={styles.dashboardstats__hero}>
          <span className={styles.dashboardstats__herolabel}>{left < 0 ? '모자란 돈' : '남은 돈'}</span>
          <CountUpAmount
            value={left}
            tone={left < 0 ? 'expense' : 'income'}
            size="hero"
            isFit
          />
          <span className={styles.dashboardstats__heronote}>{outflow ?? '\u00a0'}</span>
        </p>

        {/* 번 돈과 쓴 돈을 좌우 상자로 나눠, 각각 어디서 들어오고 어디로 나갔는지 몇 줄씩 보여 준다. */}
        <div className={styles.dashboardstats__boxes}>
          <MoneyBox
            kind="income"
            label="번 돈"
            total={income}
            rows={incomeRows.data}
            emptyText="아직 들어온 돈이 없어요"
            href={transactionsPath({ type: 'INCOME', yearMonth })}
            rowHrefOf={(row) => transactionsPath({ type: 'INCOME', yearMonth, categoryId: row.categoryId })}
          />
          <MoneyBox
            kind="expense"
            label="쓴 돈"
            total={expense}
            rows={expenseRows.data}
            emptyText="아직 쓴 돈이 없어요"
            footnote={delta}
            href={transactionsPath({ type: 'EXPENSE', yearMonth })}
            rowHrefOf={(row) => transactionsPath({ type: 'EXPENSE', yearMonth, categoryId: row.categoryId })}
          />
        </div>
      </Reveal>
    </Card>
  );
}
