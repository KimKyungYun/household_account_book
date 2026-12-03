import dayjs from 'dayjs';
import { shiftYearMonth, todayInSeoul } from '@/utils/ts/formatDate';
import type { DateString } from '@/utils/ts/formatDate';

/**
 * 월급일 기준 기간.
 *
 * 기간은 'YYYY-MM' 키 하나로 부른다. 키는 **기간이 시작하는 달**이다 —
 * 월급일이 25일이면 `2026-11` 은 2026-11-25 ~ 2026-12-24 다.
 * 월급일이 1일이면 키가 곧 달력 월이라 지금까지의 동작과 같다.
 *
 * 월급일이 29~31일이면 그 달 말일로 맞춘다(반복 거래의 31일 규칙과 같다).
 * 그래서 기간끼리 빈 날이나 겹치는 날 없이 이어진다.
 */

/** 월급일을 정하지 않은 가구의 기준 — 달력 월. */
export const DEFAULT_START_DAY = 1;
export const MIN_START_DAY = 1;
export const MAX_START_DAY = 31;

export interface PeriodRange {
  /** 기간 첫날 (포함) */
  from: DateString;
  /** 다음 기간 첫날 (제외) */
  toExclusive: DateString;
}

/** 그 달에서 기간이 시작하는 날짜. 말일보다 큰 월급일은 말일로 맞춘다. */
function startDateOf(yearMonth: string, startDay: number): DateString {
  const lastDay = dayjs(`${yearMonth}-01`).daysInMonth();
  const day = Math.min(startDay, lastDay);

  return `${yearMonth}-${String(day).padStart(2, '0')}`;
}

/** 키가 가리키는 기간의 [첫날, 다음 기간 첫날) 반개구간. 기간 필터는 항상 이 형태로 넘긴다. */
export function periodRange(key: string, startDay: number): PeriodRange {
  return { from: startDateOf(key, startDay), toExclusive: startDateOf(shiftYearMonth(key, 1), startDay) };
}

/** 기간의 마지막 날 (포함). 반복 거래를 기간 끝까지 미리 만들 때 상한으로 쓴다. */
export function periodEnd(key: string, startDay: number): DateString {
  return dayjs(periodRange(key, startDay).toExclusive).subtract(1, 'day').format('YYYY-MM-DD');
}

/** 날짜가 속한 기간의 키. */
export function periodKeyOf(date: DateString, startDay: number): string {
  const yearMonth = date.slice(0, 7);

  return date >= startDateOf(yearMonth, startDay) ? yearMonth : shiftYearMonth(yearMonth, -1);
}

/** 오늘이 속한 기간의 키. */
export function currentPeriodKey(startDay: number): string {
  return periodKeyOf(todayInSeoul(), startDay);
}

/** from ~ to 키 사이의 기간 키 목록 (양끝 포함). */
export function periodKeysBetween(from: string, to: string): string[] {
  const keys: string[] = [];
  for (let cursor = from; cursor <= to; cursor = shiftYearMonth(cursor, 1)) keys.push(cursor);

  return keys;
}

/**
 * 기간 이름.
 *  - 월급일 1일: '2026년 12월'
 *  - 그 밖: '11.25 ~ 12.24'. 올해가 아닌 기간은 연도를 붙이고, 해를 넘기면 끝 날짜에도 연도를 붙인다.
 */
export function formatPeriodLabel(key: string, startDay: number): string {
  if (startDay === DEFAULT_START_DAY) {
    const [year, month] = key.split('-');

    return `${year}년 ${Number(month)}월`;
  }

  const start = dayjs(periodRange(key, startDay).from);
  const end = dayjs(periodEnd(key, startDay));
  const thisYear = Number(todayInSeoul().slice(0, 4));
  const startText = start.year() === thisYear ? start.format('M.D') : start.format('YYYY.M.D');
  const endText = end.year() === start.year() ? end.format('M.D') : end.format('YYYY.M.D');

  return `${startText} ~ ${endText}`;
}

/** 차트 축처럼 좁은 칸에 쓰는 기간 이름. 월급일 1일이면 '12월', 그 밖이면 시작일 '11.25~'. */
export function formatPeriodShortLabel(key: string, startDay: number): string {
  if (startDay === DEFAULT_START_DAY) return `${Number(key.slice(5))}월`;

  return `${dayjs(periodRange(key, startDay).from).format('M.D')}~`;
}
