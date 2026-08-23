import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getProfile, updateProfile } from '../../lib/api.js';
import { useAuth } from '../../auth/useAuth.js';

export const profileQueryKey = ['profile'] as const;

export function useProfile() {
  const { session } = useAuth();

  return useQuery({
    queryKey: profileQueryKey,
    queryFn: async () => (await getProfile()).profile,
    enabled: Boolean(session),
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (displayName: string) => updateProfile(displayName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: profileQueryKey });
    },
  });
}
