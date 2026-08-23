import { useQuery } from '@tanstack/react-query';
import { getDashboardActivity } from '../../lib/api.js';

export function useDashboardActivity() {
  return useQuery({
    queryKey: ['dashboard', 'activity'],
    queryFn: async () => (await getDashboardActivity()).activity,
  });
}
