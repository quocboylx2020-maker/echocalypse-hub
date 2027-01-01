import type { VerifiedStatus } from '../types/schemas';
import styles from './StatusBadge.module.css';

export function VerifiedBadge({ status }: { status: VerifiedStatus }) {
  switch (status) {
    case 'verified':
      return <span className={`${styles.badge} ${styles.emerald}`}>Đã xác minh Global</span>;
    case 'unverified':
      return <span className={`${styles.badge} ${styles.amber}`}>Chưa xác minh (Cần ảnh)</span>;
    case 'manual_check_needed':
      return <span className={`${styles.badge} ${styles.sky}`}>Cần kiểm tra thủ công</span>;
    case 'expired':
      return <span className={`${styles.badge} ${styles.muted}`}>Hết hạn</span>;
  }
}

export function SampleDataTag({ isSample }: { isSample?: boolean }) {
  if (!isSample) return null;
  return <span className={`${styles.badge} ${styles.sample}`}>Dữ liệu mẫu</span>;
}
