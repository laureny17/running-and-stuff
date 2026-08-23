import { useExploreCategories } from '../categories/queries.js';

/**
 * Running is a seeded built-in with a stable key, but never hard-coded as an id anywhere - we
 * resolve it once here from whatever the backend actually seeded. Explore lists all global
 * categories (running included) regardless of the viewer's membership, so this works even
 * before joining.
 */
export function useRunningCategory() {
  const query = useExploreCategories();
  const category = query.data?.find((c) => c.key === 'running');
  return { category, isPending: query.isPending, isError: query.isError };
}
