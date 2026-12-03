import Button from '@/components/common/Button';
import Icon from '@/components/common/Icon';
import styles from './MonthNavigator.module.scss';

interface MonthNavigatorProps {
  /** 기간 이름 — '2026년 12월' 또는 '11.25 ~ 12.24' */
  label: string;
  /** 몇 기간 옮길지. 이전 기간은 -1, 다음 기간은 1. */
  onShift: (months: number) => void;
}

/** 이전 기간 · 2026년 10월 · 다음 기간. 거래 내역과 반복 거래 탭이 같은 기간을 함께 옮긴다. */
export default function MonthNavigator({ label, onShift }: MonthNavigatorProps) {
  return (
    <div className={styles.monthnavigator}>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => onShift(-1)}
        aria-label="이전 기간"
        iconLeft={<Icon
          name="chevronLeft"
          size={16}
        />}
      >
        이전 기간
      </Button>
      <span className={styles.monthnavigator__label}>{label}</span>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => onShift(1)}
        aria-label="다음 기간"
        iconRight={<Icon
          name="chevronRight"
          size={16}
        />}
      >
        다음 기간
      </Button>
    </div>
  );
}
