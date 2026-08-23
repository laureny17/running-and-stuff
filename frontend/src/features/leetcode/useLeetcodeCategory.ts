import { useExploreCategories } from '../categories/queries.js';

/** Same idea as running's resolver - leetcode is a seeded built-in resolved by key, never a
 * hard-coded id. See features/running/useRunningCategory.ts for the reasoning. */
export function useLeetcodeCategory() {
  const query = useExploreCategories();
  const category = query.data?.find((c) => c.key === 'leetcode');
  return { category, isPending: query.isPending, isError: query.isError };
}
