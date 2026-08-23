import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createGenericEntry,
  deleteGenericEntry,
  getGenericEntries,
  getGenericGraph,
  getGenericRankings,
  getGenericStats,
  updateGenericEntry,
  type GraphRange,
  type GraphView,
} from '../../lib/api.js';
import { exploreQueryKey, myCategoriesQueryKey } from '../categories/queries.js';

const base = (categoryId: string) => ['generic', categoryId] as const;

export function useGenericEntries(categoryId: string) {
  return useQuery({
    queryKey: [...base(categoryId), 'entries'],
    queryFn: async () => (await getGenericEntries(categoryId)).entries,
  });
}

export function useGenericStats(categoryId: string) {
  return useQuery({
    queryKey: [...base(categoryId), 'stats'],
    queryFn: async () => (await getGenericStats(categoryId)).stats,
  });
}

export function useGenericRankings(categoryId: string) {
  return useQuery({
    queryKey: [...base(categoryId), 'rankings'],
    queryFn: async () => (await getGenericRankings(categoryId)).rankings,
  });
}

export function useGenericGraph(
  categoryId: string,
  params: { view: GraphView; range: GraphRange },
) {
  return useQuery({
    queryKey: [...base(categoryId), 'graph', params],
    queryFn: async () => (await getGenericGraph(categoryId, params)).graph,
  });
}

function useInvalidateGeneric(categoryId: string) {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: base(categoryId) });
    queryClient.invalidateQueries({ queryKey: exploreQueryKey });
    queryClient.invalidateQueries({ queryKey: myCategoriesQueryKey });
  };
}

export function useCreateGenericEntry(categoryId: string) {
  const invalidate = useInvalidateGeneric(categoryId);
  return useMutation({
    mutationFn: (body: { activityDate: string; value: number | string | boolean }) =>
      createGenericEntry(categoryId, body),
    onSuccess: invalidate,
  });
}

export function useUpdateGenericEntry(categoryId: string) {
  const invalidate = useInvalidateGeneric(categoryId);
  return useMutation({
    mutationFn: ({
      entryId,
      ...body
    }: {
      entryId: string;
      activityDate?: string;
      value?: number | string | boolean;
    }) => updateGenericEntry(categoryId, entryId, body),
    onSuccess: invalidate,
  });
}

export function useDeleteGenericEntry(categoryId: string) {
  const invalidate = useInvalidateGeneric(categoryId);
  return useMutation({
    mutationFn: (entryId: string) => deleteGenericEntry(categoryId, entryId),
    onSuccess: invalidate,
  });
}
