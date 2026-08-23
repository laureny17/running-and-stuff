import { useQuery } from '@tanstack/react-query';
import { getProfile } from '../../lib/api.js';
import { useAuth } from '../../auth/useAuth.js';

export function useProfile() {
  const { session } = useAuth();

  return useQuery({
    queryKey: ['profile'],
    queryFn: async () => (await getProfile()).profile,
    enabled: Boolean(session),
  });
}
