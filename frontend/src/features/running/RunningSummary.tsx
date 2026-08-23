import { useRunningStats } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import styles from './RunningSummary.module.css';

function round(n: number): string {
  return (Math.round(n * 10) / 10).toString();
}

export function RunningSummary({ categoryId }: { categoryId: string }) {
  const { data: stats, isPending, isError } = useRunningStats(categoryId);

  if (isPending) return <LoadingState />;
  if (isError) return null;

  return (
    <div className={styles.grid}>
      <Stat value={stats.totalRuns} label="total runs" />
      <Stat value={`${round(stats.totalMiles)}`} label="total miles" />
      <Stat value={round(stats.averageMiles)} label="avg run" />
      <Stat value={round(stats.longestRun)} label="longest run" />
    </div>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <div className={styles.card}>
      <div className={styles.value}>{value}</div>
      <div className={styles.label}>{label}</div>
    </div>
  );
}
