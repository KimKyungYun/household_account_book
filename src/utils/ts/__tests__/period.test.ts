import { describe, expect, it } from 'vitest';
import { formatPeriodShortLabel, periodEnd, periodKeyOf, periodKeysBetween, periodRange } from '@/utils/ts/period';

describe('periodRange', () => {
  it('월급일 1일이면 달력 월과 같다', () => {
    expect(periodRange('2026-12', 1)).toEqual({ from: '2026-12-01', toExclusive: '2027-01-01' });
  });

  it('월급일 25일이면 키가 시작하는 달의 25일부터 다음 달 24일까지다', () => {
    expect(periodRange('2026-11', 25)).toEqual({ from: '2026-11-25', toExclusive: '2026-12-25' });
    expect(periodEnd('2026-11', 25)).toBe('2026-12-24');
  });

  it('말일보다 큰 월급일은 그 달 말일로 맞추고, 기간끼리 빈 날 없이 이어진다', () => {
    expect(periodRange('2026-01', 31)).toEqual({ from: '2026-01-31', toExclusive: '2026-02-28' });
    expect(periodRange('2026-02', 31)).toEqual({ from: '2026-02-28', toExclusive: '2026-03-31' });
  });
});

describe('periodKeyOf', () => {
  it('월급일 전날까지는 앞 기간이다', () => {
    expect(periodKeyOf('2026-12-24', 25)).toBe('2026-11');
    expect(periodKeyOf('2026-12-25', 25)).toBe('2026-12');
  });

  it('해를 넘기는 기간도 시작한 달을 키로 쓴다', () => {
    expect(periodKeyOf('2027-01-10', 25)).toBe('2026-12');
  });

  it('2월처럼 짧은 달은 말일이 기간 시작일이다', () => {
    expect(periodKeyOf('2026-02-27', 30)).toBe('2026-01');
    expect(periodKeyOf('2026-02-28', 30)).toBe('2026-02');
  });
});

describe('periodKeysBetween', () => {
  it('양끝을 포함한다', () => {
    expect(periodKeysBetween('2026-11', '2027-01')).toEqual(['2026-11', '2026-12', '2027-01']);
  });
});

describe('formatPeriodShortLabel', () => {
  it('월급일 1일이면 월 이름, 그 밖이면 시작일이다', () => {
    expect(formatPeriodShortLabel('2026-12', 1)).toBe('12월');
    expect(formatPeriodShortLabel('2026-11', 25)).toBe('11.25~');
  });
});
