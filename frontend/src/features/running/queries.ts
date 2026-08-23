import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createRunningEntry,
  deleteRunningEntry,
  getRunningEntries,
  getRunningGraph,
  getRunningRankings,
  getRunningStats,
  updateRunningEntry,
  type GraphRange,
  type GraphView,
  type RunningRankingMetric,
} from '../../lib/api.js';
import { exploreQueryKey, myCategoriesQueryKey } from '../categories/queries.js';

const base = (categoryId: string) => ['running', categoryId] as const;

export function useRunningEntries(categoryId: string) {
  return useQuery({
    queryKey: [...base(categoryId), 'entries'],
    queryFn: async () => (await getRunningEntries(categoryId)).entries,
  });
}

export function useRunningRankings(categoryId: string, metric: RunningRankingMetric) {
  return useQuery({
    queryKey: [...base(categoryId), 'rankings', metric],
    queryFn: async () => (await getRunningRankings(categoryId, metric)).rankings,
  });
}

export function useRunningStats(categoryId: string) {
  return useQuery({
    queryKey: [...base(categoryId), 'stats'],
    queryFn: async () => (await getRunningStats(categoryId)).stats,
  });
}

export function useRunningGraph(
  categoryId: string,
  params: { metric: RunningRankingMetric; view: GraphView; range: GraphRange },
) {
  return useQuery({
    queryKey: [...base(categoryId), 'graph', params],
    queryFn: () => getRunningGraph(categoryId, params),
  });
}

function useInvalidateRunning(categoryId: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: base(categoryId) });
    // joining auto-happens on first add in some flows elsewhere; category/explore membership
    // state doesn't change from logging activity, but member counts embedded in explore might.
    queryClient.invalidateQueries({ queryKey: exploreQueryKey });
    queryClient.invalidateQueries({ queryKey: myCategoriesQueryKey });
  };
}

export function useCreateRunningEntry(categoryId: string) {
  const invalidate = useInvalidateRunning(categoryId);
  return useMutation({
    mutationFn: (body: { activityDate: string; distanceMiles: number }) =>
      createRunningEntry(categoryId, body),
    onSuccess: invalidate,
  });
}

export function useUpdateRunningEntry(categoryId: string) {
  const invalidate = useInvalidateRunning(categoryId);
  return useMutation({
    mutationFn: ({
      entryId,
      ...body
    }: {
      entryId: string;
      activityDate?: string;
      distanceMiles?: number;
    }) => updateRunningEntry(categoryId, entryId, body),
    onSuccess: invalidate,
  });
}

export function useDeleteRunningEntry(categoryId: string) {
  const invalidate = useInvalidateRunning(categoryId);
  return useMutation({
    mutationFn: (entryId: string) => deleteRunningEntry(categoryId, entryId),
    onSuccess: invalidate,
  });
}
