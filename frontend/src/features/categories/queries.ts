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
    onMutate: async (categoryId) => {
      await queryClient.cancelQueries({ queryKey: exploreQueryKey });
      const previousExplore = queryClient.getQueryData<Awaited<ReturnType<typeof getExploreCategories>>['categories']>(
        exploreQueryKey,
      );

      queryClient.setQueryData<Awaited<ReturnType<typeof getExploreCategories>>['categories']>(
        exploreQueryKey,
        (current) =>
          current?.map((category) =>
            category.id === categoryId
              ? {
                  ...category,
                  joined: true,
                  memberCount: category.joined ? category.memberCount : category.memberCount + 1,
                }
              : category,
          ),
      );

      return { previousExplore };
    },
    onError: (_error, _categoryId, context) => {
      queryClient.setQueryData(exploreQueryKey, context?.previousExplore);
    },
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
    onMutate: async (categoryId) => {
      await queryClient.cancelQueries({ queryKey: exploreQueryKey });
      const previousExplore = queryClient.getQueryData<Awaited<ReturnType<typeof getExploreCategories>>['categories']>(
        exploreQueryKey,
      );

      queryClient.setQueryData<Awaited<ReturnType<typeof getExploreCategories>>['categories']>(
        exploreQueryKey,
        (current) =>
          current?.map((category) =>
            category.id === categoryId
              ? {
                  ...category,
                  joined: false,
                  memberCount: category.joined
                    ? Math.max(0, category.memberCount - 1)
                    : category.memberCount,
                }
              : category,
          ),
      );

      return { previousExplore };
    },
    onError: (_error, _categoryId, context) => {
      queryClient.setQueryData(exploreQueryKey, context?.previousExplore);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: exploreQueryKey });
      queryClient.invalidateQueries({ queryKey: myCategoriesQueryKey });
    },
  });
}
