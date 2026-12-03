import { PATH } from '@/routes/paths';
import type { IconName } from '@/components/common/Icon';

export interface NavItem {
  href: string;
  label: string;
  icon: IconName;
}

/** 데스크톱 사이드바 — 뎁스 없이 한 단이다. 화면이 일곱 개뿐이라 접을 이유가 없다. */
export const SIDEBAR_NAV: readonly NavItem[] = [
  { href: PATH.DASHBOARD, label: '대시보드', icon: 'dashboard' },
  { href: PATH.TRANSACTIONS, label: '거래', icon: 'ledger' },
  { href: PATH.CALENDAR, label: '달력', icon: 'calendar' },
  { href: PATH.BUDGETS, label: '예산', icon: 'budget' },
  { href: PATH.ASSETS, label: '자산', icon: 'wallet' },
  { href: PATH.RECURRINGS, label: '반복 거래', icon: 'repeat' },
  { href: PATH.REPORTS, label: '리포트', icon: 'report' },
  { href: PATH.CATEGORIES, label: '분류', icon: 'category' },
  { href: PATH.SETTINGS, label: '설정', icon: 'settings' },
];

/**
 * 모바일 하단탭 — 엄지로 닿는 자리에 네 개. 가운데는 등록 버튼이다.
 *
 * 나머지 화면(예산·자산·반복 거래·리포트·분류·설정)은 마지막 '메뉴' 자리에서 열리는
 * 전체 메뉴 드로어가 맡는다. 그래서 여기는 **링크 세 개**뿐이다.
 */
export const MOBILE_NAV: readonly NavItem[] = [
  { href: PATH.DASHBOARD, label: '대시보드', icon: 'dashboard' },
  { href: PATH.CALENDAR, label: '달력', icon: 'calendar' },
  { href: PATH.TRANSACTIONS, label: '거래', icon: 'ledger' },
];

const TITLE_BY_PATH: Record<string, string> = {
  [PATH.DASHBOARD]: '대시보드',
  [PATH.TRANSACTIONS]: '거래',
  [PATH.CALENDAR]: '달력',
  [PATH.TRANSACTION_NEW]: '거래 등록',
  [PATH.BUDGETS]: '예산',
  [PATH.ASSETS]: '자산',
  [PATH.RECURRINGS]: '반복 거래',
  [PATH.REPORTS]: '리포트',
  [PATH.CLOSING]: '남은 돈 정리',
  [PATH.CATEGORIES]: '분류',
  [PATH.SETTINGS]: '설정',
};

export function titleOfPath(pathname: string): string {
  if (TITLE_BY_PATH[pathname]) return TITLE_BY_PATH[pathname];

  const matched = Object.keys(TITLE_BY_PATH)
    .filter((path) => path !== '/' && pathname.startsWith(path))
    .sort((a, b) => b.length - a.length)[0];

  return matched ? TITLE_BY_PATH[matched] ?? '모아' : '모아';
}
