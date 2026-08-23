import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createCategory,
  getCategory,
  getExploreCategories,
  getMyCategories,
  joinCategory,
  leaveCategory,
  type CreateCategoryInput,
} from '../../lib/api.js';

export const exploreQueryKey = ['explore'] as const;
export const myCategoriesQueryKey = ['categories'] as const;
export const categoryQueryKey = (id: string) => ['categories', id] as const;

export function useCategory(categoryId: string) {
  return useQuery({
    queryKey: categoryQueryKey(categoryId),
    queryFn: async () => (await getCategory(categoryId)).category,
  });
}

export function useExploreCategories() {
  return useQuery({
    queryKey: exploreQueryKey,
    queryFn: async () => (await getExploreCategories()).categories,
  });
}

export function useMyCategories() {
  return useQuery({
    queryKey: myCategoriesQueryKey,
    queryFn: async () => (await getMyCategories()).categories,
  });
}

export function useJoinCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryId: string) => joinCategory(categoryId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: exploreQueryKey });
      queryClient.invalidateQueries({ queryKey: myCategoriesQueryKey });
    },
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateCategoryInput) => createCategory(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: exploreQueryKey });
      queryClient.invalidateQueries({ queryKey: myCategoriesQueryKey });
    },
  });
}

export function useLeaveCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryId: string) => leaveCategory(categoryId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: exploreQueryKey });
      queryClient.invalidateQueries({ queryKey: myCategoriesQueryKey });
    },
  });
}
