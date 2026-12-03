'use client';

import dayjs from 'dayjs';
import Amount from '@/components/common/Amount';
import type { DailyTotalDto } from '@/service/stats/type';
import type { PeriodRange } from '@/utils/ts/period';
import styles from './MonthGrid.module.scss';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

interface MonthGridProps {
  /** 표시할 기간. 월급일 기준이면 두 달에 걸친다. */
  range: PeriodRange;
  /** 날짜 → 그날 요약. 없는 날은 빈 칸으로 그린다. */
  totals: Map<string, DailyTotalDto>;
  /** 'YYYY-MM-DD' — 오늘 표시용. */
  today: string;
  /** 고른 날짜. 대시보드처럼 고르지 않는 자리에서는 넘기지 않는다. */
  selected?: string;
  onSelect: (date: string) => void;
  /**
   * `full` 은 달력 화면, `compact` 는 대시보드처럼 곁들여 놓는 자리.
   * compact 는 칸이 낮고 금액을 한 줄만 적는다.
   */
  variant?: 'full' | 'compact';
}

/**
 * 기간을 주 단위로 자른 칸 목록.
 *
 * 앞뒤로 빈 칸을 채워 항상 일요일에 시작하고 토요일에 끝나게 한다. 빈 칸이 없으면
 * 첫날이 수요일인 기간에서 요일 줄과 날짜가 어긋난다.
 */
function buildCells({ from, toExclusive }: PeriodRange): (string | null)[] {
  const lead = dayjs(from).day();

  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let cursor = dayjs(from); cursor.isBefore(dayjs(toExclusive)); cursor = cursor.add(1, 'day')) {
    cells.push(cursor.format('YYYY-MM-DD'));
  }
  while (cells.length % 7 !== 0) cells.push(null);

  return cells;
}

/**
 * 칸에 적을 날짜. 기간이 두 달에 걸치면 달이 바뀌는 칸과 첫 칸에 월을 함께 적는다.
 * 달력 월(1일 시작)이면 첫 칸도 1일이라 숫자만 적는다.
 */
function dayLabelOf(date: string, from: string): string {
  const day = Number(date.slice(8));
  const isMonthEdge = date === from ? day !== 1 : day === 1;

  return isMonthEdge ? `${Number(date.slice(5, 7))}/${day}` : String(day);
}

/** 달력 격자. 달력 화면과 대시보드가 같은 그림을 쓴다. */
export function MonthGrid({ range, totals, today, selected, onSelect, variant = 'full' }: MonthGridProps) {
  const cells = buildCells(range);

  return (
    <div
      className={styles.monthgrid}
      data-variant={variant}
      role="grid"
    >
      {WEEKDAYS.map((label) => (
        <span
          key={label}
          className={styles.monthgrid__weekday}
          role="columnheader"
        >
          {label}
        </span>
      ))}

      {cells.map((date, index) => {
        if (!date) {
          return (
            <span
              key={`blank-${index}`}
              className={styles.monthgrid__blank}
              aria-hidden="true"
            />
          );
        }

        const row = totals.get(date);

        return (
          <button
            key={date}
            type="button"
            className={styles.monthgrid__day}
            data-today={date === today ? 'true' : undefined}
            data-selected={date === selected ? 'true' : undefined}
            data-future={date > today ? 'true' : undefined}
            aria-pressed={selected ? date === selected : undefined}
            onClick={() => onSelect(date)}
          >
            <span className={styles.monthgrid__daynum}>{dayLabelOf(date, range.from)}</span>
            {row && row.income > 0 && (
              <Amount
                value={row.income}
                tone="income"
                size="small"
                withUnit={false}
                isCompact
                className={`${styles.monthgrid__daymoney} ${styles.monthgrid__dayincome}`}
              />
            )}
            {row && row.expense > 0 && (
              <Amount
                value={row.expense}
                tone="expense"
                size="small"
                withUnit={false}
                isCompact
                signMode="tone"
                className={`${styles.monthgrid__daymoney} ${styles.monthgrid__dayexpense}`}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export default MonthGrid;
