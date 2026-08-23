import { useRunningStats } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { StatGrid } from '../../components/StatGrid.js';

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

export function RunningSummary({ categoryId }: { categoryId: string }) {
  const { data: stats, isPending, isError } = useRunningStats(categoryId);

  if (isPending) return <LoadingState />;
  if (isError) return null;

  return (
    <StatGrid
      stats={[
        { value: stats.totalRuns, label: 'total runs' },
        { value: round(stats.totalMiles), label: 'total miles' },
        { value: round(stats.averageMiles), label: 'avg run' },
        { value: round(stats.longestRun), label: 'longest run' },
      ]}
    />
  );
}
