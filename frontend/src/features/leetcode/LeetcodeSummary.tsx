import { useLeetcodeStats } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { StatGrid } from '../../components/StatGrid.js';

export function LeetcodeSummary({ categoryId }: { categoryId: string }) {
  const { data: stats, isPending, isError } = useLeetcodeStats(categoryId);

  if (isPending) return <LoadingState />;
  if (isError) return null;

  return (
    <StatGrid
      stats={[
        { value: stats.total, label: 'total' },
        { value: stats.easy, label: 'easy' },
        { value: stats.medium, label: 'medium' },
        { value: stats.hard, label: 'hard' },
      ]}
    />
  );
}
