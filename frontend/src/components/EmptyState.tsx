import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './EmptyState.module.css';

export function EmptyState({
  text,
  actionLabel,
  actionTo,
  onAction,
}: {
  text: ReactNode;
  actionLabel?: string;
  actionTo?: string;
  onAction?: () => void;
}) {
  return (
    <div className={styles.wrap}>
      <p className={styles.text}>{text}</p>
      {actionLabel && actionTo && (
        <Link className={styles.action} to={actionTo}>
          {actionLabel}
        </Link>
      )}
      {actionLabel && onAction && (
        <button type="button" className={styles.action} onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
