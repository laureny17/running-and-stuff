import { useGenericRankings } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { EmptyState } from '../../components/EmptyState.js';
import { RankingList } from '../../components/RankingList.js';
import type { CategoryInputType, GenericRankingDto } from '../../lib/api.js';

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

function primaryMetric(inputType: CategoryInputType, unit: string | null, r: GenericRankingDto) {
  if (inputType === 'boolean') return `${r.completedCount} completed`;
  if (inputType === 'duration') return `${Math.round((r.total ?? 0) / 60)} min`;
  return `${round(r.total ?? 0)}${unit ? ` ${unit}` : ''}`;
}

function secondaryMetric(inputType: CategoryInputType, r: GenericRankingDto) {
  if (inputType === 'boolean') return `${r.completionPercentage}% · ${r.count} entries`;
  return `${r.count} entries`;
}

export function GenericRankings({
  categoryId,
  inputType,
  unit,
}: {
  categoryId: string;
  inputType: CategoryInputType;
  unit: string | null;
}) {
  const { data: rankings, isPending, isError } = useGenericRankings(categoryId);

  if (isPending) return <LoadingState />;
  if (isError) return <EmptyState text="couldn't load rankings." />;
  if (!rankings) return null; // time categories have no ranking-worthy metric
  if (rankings.length === 0) return <EmptyState text="no entries yet." />;

  return (
    <RankingList
      rows={rankings.map((r) => ({
        userId: r.userId,
        displayName: r.displayName,
        primary: primaryMetric(inputType, unit, r),
        secondary: secondaryMetric(inputType, r),
      }))}
    />
  );
}
