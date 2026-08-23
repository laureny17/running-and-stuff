import { useState } from 'react';
import { useRunningRankings } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { SegmentedControl } from '../../components/SegmentedControl.js';
import { RankingList } from '../../components/RankingList.js';
import styles from './RunningRankings.module.css';
import type { RunningRankingMetric } from '../../lib/api.js';

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

export function RunningRankings({ categoryId }: { categoryId: string }) {
  const [metric, setMetric] = useState<RunningRankingMetric>('runs');
  const { data: rankings, isPending, isError } = useRunningRankings(categoryId, metric);

  return (
    <section className={styles.section}>
      <div className={styles.headerRow}>
        <h2 className={styles.heading}>rankings</h2>
        <SegmentedControl
          label="rank by"
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'runs', label: 'runs' },
            { value: 'miles', label: 'miles' },
          ]}
        />
      </div>

      {isPending && <LoadingState />}
      {isError && <EmptyState text="couldn't load rankings." />}
      {rankings && rankings.length === 0 && <EmptyState text="no runs yet." />}

      {rankings && rankings.length > 0 && (
        <RankingList
          rows={rankings.map((r) => ({
            userId: r.userId,
            displayName: r.displayName,
            primary: metric === 'runs' ? `${r.runCount} runs` : `${round(r.totalMiles)} mi`,
            secondary: metric === 'runs' ? `${round(r.totalMiles)} mi` : `${r.runCount} runs`,
          }))}
        />
      )}
    </section>
  );
}
