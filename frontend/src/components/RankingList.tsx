import styles from './RankingList.module.css';

export interface RankingRow {
  userId: string;
  displayName: string;
  primary: string;
  secondary: string;
}

export function RankingList({ rows }: { rows: RankingRow[] }) {
  return (
    <ol className={styles.list}>
      {rows.map((row, index) => (
        <li className={styles.row} key={row.userId}>
          <div className={styles.rankName}>
            <span className={styles.rank}>{index + 1}</span>
            <span className={styles.name}>{row.displayName}</span>
          </div>
          <div className={styles.metrics}>
            <div className={styles.primaryMetric}>{row.primary}</div>
            <div className={styles.secondaryMetric}>{row.secondary}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}
