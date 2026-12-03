'use client';

import { useMemo } from 'react';
import { useMe } from '@/hooks/useMe';
import {
  currentPeriodKey,
  DEFAULT_START_DAY,
  formatPeriodLabel,
  formatPeriodShortLabel,
  periodEnd,
  periodKeyOf,
  periodRange,
} from '@/utils/ts/period';

/**
 * 가구의 월급일로 계산한 기간 도구.
 *
 * 화면마다 월급일을 따로 읽어 계산하면 같은 자리에 다른 기간이 표시될 수 있어 여기 한 곳에서 묶는다.
 * 월급일을 불러오기 전에는 `isReady` 가 false 다 — 그동안 기간 데이터를 조회하면
 * 달력 월로 한 번 받았다가 다시 받게 되므로, 조회는 `enabled: isReady` 로 막는다.
 */
export function usePeriod() {
  const me = useMe();
  const loaded = me.data?.household?.fiscalStartDay;
  const startDay = loaded ?? DEFAULT_START_DAY;

  return useMemo(
    () => ({
      startDay,
      isReady: loaded !== undefined,
      currentKey: currentPeriodKey(startDay),
      rangeOf: (key: string) => periodRange(key, startDay),
      endOf: (key: string) => periodEnd(key, startDay),
      keyOf: (date: string) => periodKeyOf(date, startDay),
      labelOf: (key: string) => formatPeriodLabel(key, startDay),
      shortLabelOf: (key: string) => formatPeriodShortLabel(key, startDay),
    }),
    [loaded, startDay],
  );
}
