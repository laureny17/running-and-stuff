import { useState } from 'react';
import { useLeetcodeGraph } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { SegmentedControl } from '../../components/SegmentedControl.js';
import { MultiUserLineChart } from '../../components/MultiUserLineChart.js';
import type { GraphRange, GraphView, LeetcodeRankingMetric } from '../../lib/api.js';
import styles from './LeetcodeGraph.module.css';

export function LeetcodeGraph({ categoryId }: { categoryId: string }) {
  const [metric, setMetric] = useState<LeetcodeRankingMetric>('total');
  const [view, setView] = useState<GraphView>('daily');
  const [range, setRange] = useState<GraphRange>('30d');

  const { data, isPending, isError } = useLeetcodeGraph(categoryId, { metric, view, range });

  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>progress</h2>
      <div className={styles.controls}>
        <SegmentedControl
          label="difficulty"
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'total', label: 'all' },
            { value: 'easy', label: 'easy' },
            { value: 'medium', label: 'medium' },
            { value: 'hard', label: 'hard' },
          ]}
        />
        <SegmentedControl
          label="view"
          value={view}
          onChange={setView}
          options={[
            { value: 'daily', label: 'daily' },
            { value: 'cumulative', label: 'cumulative' },
          ]}
        />
        <SegmentedControl
          label="range"
          value={range}
          onChange={setRange}
          options={[
            { value: '7d', label: '7d' },
            { value: '30d', label: '30d' },
            { value: '90d', label: '90d' },
            { value: 'all', label: 'all' },
          ]}
        />
      </div>

      {isPending && <LoadingState />}
      {isError && <EmptyState text="couldn't load the graph." />}
      {data && (
        <MultiUserLineChart
          dates={data.dates}
          series={data.series}
          valueLabel={metric === 'total' ? 'problems' : metric}
        />
      )}
    </section>
  );
}
