import styles from './StatGrid.module.css';

export interface Stat {
  value: string | number;
  label: string;
}

export function StatGrid({ stats }: { stats: Stat[] }) {
  return (
    <div className={styles.grid}>
      {stats.map((stat) => (
        <div className={styles.card} key={stat.label}>
          <div className={styles.value}>{stat.value}</div>
          <div className={styles.label}>{stat.label}</div>
        </div>
      ))}
    </div>
  );
}
