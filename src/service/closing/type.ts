import type { PeriodClosingStatus } from '@/generated/prisma/enums';

/** 정리한 결과. 정리하지 않은 기간은 null 이다. */
export interface ClosingResultDto {
  status: PeriodClosingStatus;
  /** 정리할 때 화면에 보인 남은 돈 */
  leftAmount: number;
  /** 자산에 넣은 금액과 자산. 넘긴 기간은 null. */
  savedAmount: number | null;
  assetName: string | null;
  closedAt: string;
}

/** 정리 화면 한 기간의 요약. 금액은 대시보드 요약(OverviewDto)과 같은 방식으로 계산한다. */
export interface ClosingDto {
  periodKey: string;
  /** 기간 첫날·마지막 날 'YYYY-MM-DD' */
  from: string;
  to: string;
  /** 기간이 끝났는지. 끝나기 전에 정리하면 이후 거래는 남은 돈에 따로 반영된다. */
  isEnded: boolean;
  income: number;
  expense: number;
  saved: number;
  loanPrincipal: number;
  left: number;
  result: ClosingResultDto | null;
}

/** 마감 알림을 띄울 기간. 없으면 null. */
export interface ClosingReminderDto {
  periodKey: string;
  left: number;
  isEnded: boolean;
}
