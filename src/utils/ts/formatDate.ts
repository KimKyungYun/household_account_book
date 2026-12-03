import dayjs from 'dayjs';
import 'dayjs/locale/ko';

// 요일(ddd)을 '수'처럼 한국어로 적는다. 지정하지 않으면 'Wed'로 나온다.
dayjs.locale('ko');

/** 앱 안에서 날짜는 항상 'YYYY-MM-DD' 문자열로 다룬다. Date 객체를 돌려 쓰지 않는다. */
export type DateString = string;

export const KST_OFFSET_MINUTES = 9 * 60;

/** 'Asia/Seoul' 기준 오늘. 서버가 UTC 여도 날짜가 밀리지 않는다. */
export function todayInSeoul(): DateString {
  const now = new Date();
  const seoul = new Date(now.getTime() + (KST_OFFSET_MINUTES + now.getTimezoneOffset()) * 60_000);

  return dayjs(seoul).format('YYYY-MM-DD');
}

export function currentYearMonth(): string {
  return todayInSeoul().slice(0, 7);
}

export function formatDateLabel(date: DateString): string {
  return dayjs(date).format('M월 D일 (ddd)');
}

export function shiftYearMonth(yearMonth: string, months: number): string {
  return dayjs(`${yearMonth}-01`).add(months, 'month').format('YYYY-MM');
}
