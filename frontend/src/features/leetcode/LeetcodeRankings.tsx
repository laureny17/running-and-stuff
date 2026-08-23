import { useState } from 'react';
import { useLeetcodeRankings } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { SegmentedControl } from '../../components/SegmentedControl.js';
import { RankingList } from '../../components/RankingList.js';
import styles from './LeetcodeRankings.module.css';
import type { LeetcodeRankingMetric } from '../../lib/api.js';

export function LeetcodeRankings({ categoryId }: { categoryId: string }) {
  const [metric, setMetric] = useState<LeetcodeRankingMetric>('total');
  const { data: rankings, isPending, isError } = useLeetcodeRankings(categoryId, metric);

  return (
    <section className={styles.section}>
      <div className={styles.headerRow}>
        <h2 className={styles.heading}>rankings</h2>
        <SegmentedControl
          label="rank by"
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'total', label: 'total' },
            { value: 'easy', label: 'easy' },
            { value: 'medium', label: 'medium' },
            { value: 'hard', label: 'hard' },
          ]}
        />
      </div>

      {isPending && <LoadingState />}
      {isError && <EmptyState text="couldn't load rankings." />}
      {rankings && rankings.length === 0 && <EmptyState text="no problems logged yet." />}

      {rankings && rankings.length > 0 && (
        <RankingList
          rows={rankings.map((r) => ({
            userId: r.userId,
            displayName: r.displayName,
            primary: `${r[metric]} ${metric === 'total' ? 'total' : metric}`,
            secondary: `${r.easy} easy · ${r.medium} medium · ${r.hard} hard · ${r.total} total`,
          }))}
        />
      )}
    </section>
  );
}
