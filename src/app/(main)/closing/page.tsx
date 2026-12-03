import ClosingBoard from './components/ClosingBoard';
import styles from './Closing.module.scss';

/** 조립만 한다 — 훅을 직접 부르지 않는다. */
export default function ClosingPage() {
  return (
    <div className={styles.closing}>
      <ClosingBoard />
    </div>
  );
}
