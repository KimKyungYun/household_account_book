'use client';

import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import Button from '@/components/common/Button';
import Card from '@/components/common/Card';
import Reveal from '@/components/common/Reveal';
import CountUpAmount from '@/components/common/CountUpAmount';
import EmptyState from '@/components/common/EmptyState';
import Icon from '@/components/common/Icon';
import Modal from '@/components/common/Modal';
import { SkeletonCalendar, SkeletonRows } from '@/components/common/Skeleton';
import TransactionForm, { useIsTransactionFormSaving } from '@/components/transaction/TransactionForm';
import MonthGrid from '@/components/transaction/MonthGrid';
import TransactionRow from '@/components/transaction/TransactionRow';
import { usePeriod } from '@/hooks/usePeriod';
import { QUERY_KEY } from '@/interface/key/queryKey';
import { getTransactions } from '@/service/transaction';
import { getDailyTotals } from '@/service/stats';
import { cn } from '@/utils/ts/cn';
import { formatDateLabel, shiftYearMonth, todayInSeoul } from '@/utils/ts/formatDate';
import type { TransactionListItemDto } from '@/service/transaction/type';
import styles from './CalendarBoard.module.scss';

const CREATE_FORM_ID = 'calendar-create-form';
const EDIT_FORM_ID = 'calendar-edit-form';

export default function CalendarBoard() {
  const today = todayInSeoul();
  // 대시보드에서 날짜를 눌러 넘어오면 그 날을 펴 둔다.
  const requested = useSearchParams().get('date');
  const initial = requested && /^\d{4}-\d{2}-\d{2}$/.test(requested) ? requested : today;

  const period = usePeriod();
  // 기간을 옮기기 전에는 고른 날짜가 속한 기간을 따른다. 월급일을 불러오기 전에 정해 두면 달력 월로 굳는다.
  const [movedKey, setMovedKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<string>(initial);
  const yearMonth = movedKey ?? period.keyOf(initial);
  const [isCreating, setIsCreating] = useState(false);
  const [editing, setEditing] = useState<TransactionListItemDto | null>(null);
  const queryClient = useQueryClient();

  // 기간을 넘기는 동안 앞 기간 달력을 흐리게 남겨 둔다.
  const daily = useQuery({
    queryKey: QUERY_KEY.STATS.DAILY(yearMonth),
    queryFn: () => getDailyTotals(yearMonth),
    placeholderData: keepPreviousData,
    enabled: period.isReady,
  });

  // 앞뒤 기간 달력을 미리 받아 둔다. '이전 기간'·'다음 기간'을 누르는 순간 바로 그려진다.
  useEffect(() => {
    if (!period.isReady) return;
    for (const month of [shiftYearMonth(yearMonth, -1), shiftYearMonth(yearMonth, 1)]) {
      void queryClient.prefetchQuery({
        queryKey: QUERY_KEY.STATS.DAILY(month),
        queryFn: () => getDailyTotals(month),
      });
    }
  }, [yearMonth, queryClient, period.isReady]);

  // 고른 날짜 하루치. 달력 숫자와 같은 데이터를 두 번 세지 않고 목록만 따로 받는다.
  const dayParams = { from: selected, to: selected, pageSize: 50, sort: 'date.desc' as const, page: 1 };
  const dayList = useQuery({
    queryKey: QUERY_KEY.TRANSACTION.LIST(dayParams),
    queryFn: () => getTransactions(dayParams),
    placeholderData: keepPreviousData,
  });
  const isCreateSaving = useIsTransactionFormSaving(CREATE_FORM_ID);
  const isEditSaving = useIsTransactionFormSaving(EDIT_FORM_ID);

  const totals = useMemo(
    () => new Map((daily.data ?? []).map((row) => [row.date, row])),
    [daily.data],
  );

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: QUERY_KEY.TRANSACTION.ALL });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEY.STATS.ALL });
  };

  const moveMonth = (months: number) => {
    const next = shiftYearMonth(yearMonth, months);
    setMovedKey(next);
    // 기간을 옮기면 그 기간 첫날을 고른다 — 지난 기간의 날짜가 남아 있으면 목록이 비어 보인다.
    setSelected(next === period.currentKey ? today : period.rangeOf(next).from);
  };

  const monthTotal = (daily.data ?? []).reduce(
    (sum, row) => ({ income: sum.income + row.income, expense: sum.expense + row.expense }),
    { income: 0, expense: 0 },
  );

  return (
    <>
      <Card
        tone="feature"
        title={period.isReady ? `${period.labelOf(yearMonth)} 달력` : '달력'}
        icon="🗓️"
        description="날짜를 누르면 그날 오간 돈을 보고 바로 적을 수 있어요"
        action={
          <div className={styles.calendarboard__nav}>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => moveMonth(-1)}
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
              onClick={() => moveMonth(1)}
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
        {daily.isPending ? (
          <SkeletonCalendar />
        ) : (
          <Reveal
            className={cn(styles.calendarboard__month, { [styles['calendarboard__month--stale']]: daily.isPlaceholderData })}
            aria-busy={daily.isPlaceholderData}
          >
            <div className={styles.calendarboard__summary}>
              <span className={styles.calendarboard__summaryitem}>
                번 돈
                <CountUpAmount
                  value={monthTotal.income}
                  tone="income"
                  size="medium"
                  isCompact
                />
              </span>
              <span className={styles.calendarboard__summaryitem}>
                쓴 돈
                <CountUpAmount
                  value={monthTotal.expense}
                  tone="expense"
                  size="medium"
                  isCompact
                />
              </span>
            </div>

            <MonthGrid
              range={period.rangeOf(yearMonth)}
              totals={totals}
              today={today}
              selected={selected}
              onSelect={setSelected}
            />
          </Reveal>
        )}
      </Card>

      <Card
        title={formatDateLabel(selected)}
        icon="📝"
        description="이날 오간 돈이에요"
        isFlush
        action={
          <Button
            size="sm"
            iconLeft={<Icon
              name="plus"
              size={16}
            />}
            onClick={() => setIsCreating(true)}
          >
            이 날에 등록
          </Button>
        }
      >
        {dayList.isPending ? (
          <SkeletonRows count={3} />
        ) : (dayList.data?.items.length ?? 0) === 0 ? (
          <EmptyState
            title="이날은 기록이 없어요"
            description="'이 날에 등록'을 누르면 이 날짜로 바로 적을 수 있어요."
          />
        ) : (
          <ul
            className={cn(styles.calendarboard__list, { [styles['calendarboard__list--stale']]: dayList.isPlaceholderData })}
            aria-busy={dayList.isPlaceholderData}
          >
            {dayList.data?.items.map((transaction) => (
              <li key={transaction.id}>
                <TransactionRow
                  transaction={transaction}
                  onClick={setEditing}
                />
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        urlKey="transaction-create"
        isOpen={isCreating}
        onClose={() => setIsCreating(false)}
        title={`${formatDateLabel(selected)} 거래 등록`}
        footer={
          <div className={styles.calendarboard__actions}>
            <Button
              variant="secondary"
              onClick={() => setIsCreating(false)}
            >
              닫기
            </Button>
            <Button
              type="submit"
              form={CREATE_FORM_ID}
              isLoading={isCreateSaving}
            >
              등록
            </Button>
          </div>
        }
      >
        <TransactionForm
          mode="create"
          defaultDate={selected}
          formId={CREATE_FORM_ID}
          onSuccess={refresh}
        />
      </Modal>

      <Modal
        urlKey="transaction-edit"
        key={editing?.id ?? 'none'}
        isOpen={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="거래 수정"
        footer={
          <div className={styles.calendarboard__actions}>
            <Button
              variant="secondary"
              onClick={() => setEditing(null)}
            >
              닫기
            </Button>
            <Button
              type="submit"
              form={EDIT_FORM_ID}
              isLoading={isEditSaving}
            >
              저장
            </Button>
          </div>
        }
      >
        {editing && (
          <TransactionForm
            mode="edit"
            transaction={editing}
            formId={EDIT_FORM_ID}
            onSuccess={() => {
              refresh();
              setEditing(null);
            }}
          />
        )}
      </Modal>
    </>
  );
}
