'use client';

import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import Amount from '@/components/common/Amount';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';
import { usePeriod } from '@/hooks/usePeriod';
import { QUERY_KEY } from '@/interface/key/queryKey';
import { closingPath, PATH } from '@/routes/paths';
import { getClosingReminder } from '@/service/closing';
import { todayInSeoul } from '@/utils/ts/formatDate';
import styles from './ClosingReminder.module.scss';

/** '나중에'를 누른 기간과 날짜. 같은 날 같은 기간은 다시 띄우지 않는다. */
const DISMISS_STORAGE_KEY = 'closing-reminder-dismissed';

function dismissMarkOf(periodKey: string): string {
  return `${periodKey}:${todayInSeoul()}`;
}

function isDismissed(periodKey: string): boolean {
  if (typeof window === 'undefined') return true;

  return window.localStorage.getItem(DISMISS_STORAGE_KEY) === dismissMarkOf(periodKey);
}

/**
 * 기간 마감 알림.
 *
 * 이번 기간 마지막 3일과, 정리하지 않은 지난 기간이 있을 때 띄운다(어느 기간인지는 서버가 정한다).
 * 정리 화면에 있을 때는 띄우지 않는다.
 */
export default function ClosingReminder() {
  const router = useRouter();
  const pathname = usePathname();
  const period = usePeriod();
  const [closedKey, setClosedKey] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: QUERY_KEY.CLOSING.REMINDER(),
    queryFn: getClosingReminder,
    staleTime: 1000 * 60 * 10,
  });

  const periodKey = data?.periodKey ?? null;
  const isOpen = Boolean(periodKey)
    && pathname !== PATH.CLOSING
    && closedKey !== periodKey
    && !isDismissed(periodKey ?? '');

  const later = () => {
    if (!periodKey) return;
    window.localStorage.setItem(DISMISS_STORAGE_KEY, dismissMarkOf(periodKey));
    setClosedKey(periodKey);
  };

  // 모달을 먼저 닫으면 useModalHistory 가 쌓아 둔 기록을 되돌리면서 이 이동까지 취소한다.
  // 닫지 않고 이동만 한다 — 경로가 정리 화면으로 바뀌면 모달은 닫히고, 그날은 다시 띄우지 않는다.
  const goClosing = () => {
    if (!periodKey) return;
    window.localStorage.setItem(DISMISS_STORAGE_KEY, dismissMarkOf(periodKey));
    router.push(closingPath(periodKey));
  };

  const left = data?.left ?? 0;

  return (
    <Modal
      urlKey="closing-reminder"
      isOpen={isOpen}
      onClose={later}
      title={data?.isEnded ? '지난 기간 남은 돈 정리' : '이번 기간이 곧 끝나요'}
      description={periodKey && period.isReady ? period.labelOf(periodKey) : undefined}
      footer={
        <div className={styles.closingreminder__actions}>
          <Button
            variant="secondary"
            onClick={later}
          >
            나중에
          </Button>
          <Button onClick={goClosing}>정리하기</Button>
        </div>
      }
    >
      <p className={styles.closingreminder}>
        <span className={styles.closingreminder__label}>{left < 0 ? '모자란 돈' : '남은 돈'}</span>
        <Amount
          value={left}
          tone={left < 0 ? 'expense' : 'income'}
          size="display"
        />
      </p>
    </Modal>
  );
}
