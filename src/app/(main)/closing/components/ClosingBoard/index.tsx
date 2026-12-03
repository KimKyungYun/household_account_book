'use client';

import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import Amount from '@/components/common/Amount';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import CountUpAmount from '@/components/common/CountUpAmount';
import Icon from '@/components/common/Icon';
import Reveal from '@/components/common/Reveal';
import Skeleton, { SkeletonRows } from '@/components/common/Skeleton';
import { usePeriod } from '@/hooks/usePeriod';
import { QUERY_KEY } from '@/interface/key/queryKey';
import { getClosing } from '@/service/closing';
import { cn } from '@/utils/ts/cn';
import { shiftYearMonth, todayInSeoul } from '@/utils/ts/formatDate';
import ClosingActions from '../ClosingActions';
import ClosingResult from '../ClosingResult';
import styles from './ClosingBoard.module.scss';

/** 주소에 실려 온 기간(대시보드·마감 알림). 없거나 이상한 값이면 null — 이번 기간을 쓴다. */
function requestedKeyOf(value: string | null): string | null {
  return value && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : null;
}

/** 남은 돈 정리 — 기간 요약을 보여 주고, 아직 정리하지 않았으면 처리 방법을 선택하게 한다. */
export default function ClosingBoard() {
  const period = usePeriod();
  const requested = requestedKeyOf(useSearchParams().get('period'));
  // 기간을 옮기기 전에는 주소의 기간, 없으면 이번 기간을 따른다.
  const [movedKey, setMovedKey] = useState<string | null>(null);
  const periodKey = movedKey ?? requested ?? period.currentKey;
  const isLatest = periodKey >= period.currentKey;

  const { data, isPending, isPlaceholderData } = useQuery({
    queryKey: QUERY_KEY.CLOSING.DETAIL(periodKey),
    queryFn: () => getClosing(periodKey),
    placeholderData: keepPreviousData,
    enabled: period.isReady,
  });

  const rows = data
    ? [
      { label: '번 돈', value: data.income, tone: 'income' as const },
      { label: '쓴 돈', value: data.expense, tone: 'expense' as const },
      { label: '자산으로 옮긴 돈', value: data.saved, tone: 'transfer' as const },
      { label: '대출 원금 상환', value: data.loanPrincipal, tone: 'transfer' as const },
    ]
    : [];
  const left = data?.left ?? 0;
  // 빠진 지출은 기간 안의 날짜로 적는다. 기간이 끝났으면 마지막 날, 아니면 오늘.
  const today = todayInSeoul();
  const expenseDate = data && data.to < today ? data.to : today;

  return (
    <>
      <Card
        tone="feature"
        title={period.isReady ? period.labelOf(periodKey) : '남은 돈 정리'}
        icon="🧾"
        description={data && !data.isEnded ? '아직 진행 중인 기간이에요' : undefined}
        action={
          <div className={styles.closingboard__nav}>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setMovedKey(shiftYearMonth(periodKey, -1))}
              iconLeft={<Icon
                name="chevronLeft"
                size={16}
              />}
            >
              이전 기간
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={isLatest}
              onClick={() => setMovedKey(shiftYearMonth(periodKey, 1))}
              iconRight={<Icon
                name="chevronRight"
                size={16}
              />}
            >
              다음 기간
            </Button>
          </div>
        }
      >
        {isPending ? (
          <div
            className={styles.closingboard}
            role="status"
            aria-label="불러오는 중"
          >
            <div className={styles.closingboard__hero}>
              <Skeleton
                width={56}
                height={14}
              />
              <Skeleton
                width={200}
                height={44}
              />
            </div>
            <SkeletonRows
              count={4}
              isPadded={false}
            />
          </div>
        ) : (
          <Reveal
            className={cn(styles.closingboard, { [styles['closingboard--stale']]: isPlaceholderData })}
            aria-busy={isPlaceholderData}
          >
            <p className={styles.closingboard__hero}>
              <span className={styles.closingboard__herolabel}>{left < 0 ? '모자란 돈' : '남은 돈'}</span>
              <CountUpAmount
                value={left}
                tone={left < 0 ? 'expense' : 'income'}
                size="hero"
                isFit
              />
            </p>

            <dl className={styles.closingboard__rows}>
              {rows.map((row) => (
                <div
                  key={row.label}
                  className={styles.closingboard__row}
                >
                  <dt>{row.label}</dt>
                  <dd>
                    <Amount
                      value={row.value}
                      tone={row.tone}
                      size="small"
                    />
                  </dd>
                </div>
              ))}
            </dl>
          </Reveal>
        )}
      </Card>

      {data && (data.result ? (
        <ClosingResult
          periodKey={data.periodKey}
          result={data.result}
        />
      ) : (
        <ClosingActions
          key={data.periodKey}
          periodKey={data.periodKey}
          left={data.left}
          expenseDate={expenseDate}
        />
      ))}
    </>
  );
}
