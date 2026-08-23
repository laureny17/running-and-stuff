import { useGenericStats } from './queries.js';
import { LoadingState } from '../../components/LoadingState.js';
import { StatGrid, type Stat } from '../../components/StatGrid.js';
import type { CategoryInputType, GenericStatsDto } from '../../lib/api.js';

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

function buildStats(
  inputType: CategoryInputType,
  unit: string | null,
  stats: GenericStatsDto,
): Stat[] {
  const suffix = unit ? ` ${unit}` : '';

  if (inputType === 'boolean') {
    return [
      { value: stats.count, label: 'entries' },
      { value: stats.completedCount ?? 0, label: 'completed' },
      { value: `${stats.completionPercentage ?? 0}%`, label: 'completion' },
    ];
  }

  if (inputType === 'time') {
    return [{ value: stats.count, label: 'entries' }];
  }

  const format = (value: number | null) =>
    inputType === 'duration'
      ? `${Math.round((value ?? 0) / 60)} min`
      : `${round(value ?? 0)}${suffix}`;

  return [
    { value: stats.count, label: 'entries' },
    { value: format(stats.total), label: 'total' },
    { value: format(stats.average), label: 'avg / entry' },
    { value: format(stats.averagePerActiveDay), label: 'avg / active day' },
  ];
}

export function GenericSummary({
  categoryId,
  inputType,
  unit,
}: {
  categoryId: string;
  inputType: CategoryInputType;
  unit: string | null;
}) {
  const { data: stats, isPending, isError } = useGenericStats(categoryId);

  if (isPending) return <LoadingState />;
  if (isError || !stats) return null;

  return <StatGrid stats={buildStats(inputType, unit, stats)} />;
}
