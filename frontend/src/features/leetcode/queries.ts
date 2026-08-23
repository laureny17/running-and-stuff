import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createLeetcodeEntries,
  deleteLeetcodeEntry,
  getLeetcodeEntries,
  getLeetcodeGraph,
  getLeetcodeRankings,
  getLeetcodeStats,
  updateLeetcodeEntry,
  type GraphRange,
  type GraphView,
  type LeetcodeRankingMetric,
  type ProblemInput,
} from '../../lib/api.js';
import { exploreQueryKey, myCategoriesQueryKey } from '../categories/queries.js';

const base = (categoryId: string) => ['leetcode', categoryId] as const;

export function useLeetcodeEntries(categoryId: string) {
  return useQuery({
    queryKey: [...base(categoryId), 'entries'],
    queryFn: async () => (await getLeetcodeEntries(categoryId)).entries,
  });
}

export function useLeetcodeRankings(categoryId: string, metric: LeetcodeRankingMetric) {
  return useQuery({
    queryKey: [...base(categoryId), 'rankings', metric],
    queryFn: async () => (await getLeetcodeRankings(categoryId, metric)).rankings,
  });
}

export function useLeetcodeStats(categoryId: string) {
  return useQuery({
    queryKey: [...base(categoryId), 'stats'],
    queryFn: async () => (await getLeetcodeStats(categoryId)).stats,
  });
}

export function useLeetcodeGraph(
  categoryId: string,
  params: { metric: LeetcodeRankingMetric; view: GraphView; range: GraphRange },
) {
  return useQuery({
    queryKey: [...base(categoryId), 'graph', params],
    queryFn: () => getLeetcodeGraph(categoryId, params),
  });
}

function useInvalidateLeetcode(categoryId: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: base(categoryId) });
    queryClient.invalidateQueries({ queryKey: exploreQueryKey });
    queryClient.invalidateQueries({ queryKey: myCategoriesQueryKey });
  };
}

export function useCreateLeetcodeEntries(categoryId: string) {
  const invalidate = useInvalidateLeetcode(categoryId);
  return useMutation({
    mutationFn: (body: { activityDate: string; problems: ProblemInput[] }) =>
      createLeetcodeEntries(categoryId, body),
    onSuccess: invalidate,
  });
}

export function useUpdateLeetcodeEntry(categoryId: string) {
  const invalidate = useInvalidateLeetcode(categoryId);
  return useMutation({
    mutationFn: ({ entryId, ...body }: { entryId: string } & Partial<ProblemInput>) =>
      updateLeetcodeEntry(categoryId, entryId, body),
    onSuccess: invalidate,
  });
}

export function useDeleteLeetcodeEntry(categoryId: string) {
  const invalidate = useInvalidateLeetcode(categoryId);
  return useMutation({
    mutationFn: (entryId: string) => deleteLeetcodeEntry(categoryId, entryId),
    onSuccess: invalidate,
  });
}
