import { useState } from 'react';
import { useGenericGraph } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { SegmentedControl } from '../../components/SegmentedControl.js';
import { MultiUserLineChart } from '../../components/MultiUserLineChart.js';
import type { CategoryInputType, GraphRange, GraphView } from '../../lib/api.js';
import styles from './GenericGraph.module.css';

export function GenericGraph({
  categoryId,
  inputType,
  unit,
}: {
  categoryId: string;
  inputType: CategoryInputType;
  unit: string | null;
}) {
  const [view, setView] = useState<GraphView>('daily');
  const [range, setRange] = useState<GraphRange>('30d');
  const { data: graph, isPending, isError } = useGenericGraph(categoryId, { view, range });

  if (isPending) return <LoadingState />;
  if (isError) return <EmptyState text="couldn't load the graph." />;
  if (!graph) return null; // time categories have no graph-worthy metric

  const valueLabel =
    inputType === 'duration' ? 'min' : inputType === 'boolean' ? 'done' : (unit ?? '');

  return (
    <div>
      <div className={styles.controls}>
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
      <MultiUserLineChart
        dates={graph.dates}
        series={
          inputType === 'duration'
            ? graph.series.map((s) => ({ ...s, values: s.values.map((v) => Math.round(v / 60)) }))
            : graph.series
        }
        valueLabel={valueLabel}
      />
    </div>
  );
}
