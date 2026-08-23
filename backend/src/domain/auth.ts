import type { Profile } from './profiles.js';

export interface AuthenticatedUser {
  id: string;
  email: string | null;
}

export interface AuthContext {
  user: AuthenticatedUser;
  profile: Profile | null;
}

export type VerifyToken = (token: string) => Promise<AuthenticatedUser | null>;
export type FetchProfile = (userId: string) => Promise<Profile | null>;

/**
 * Pure auth-gate logic, decoupled from Fastify and Supabase so it can be unit tested with
 * simple stubs instead of a live database and a live Supabase project. The HTTP layer
 * (plugins/auth.ts) wires this to the real token verifier and profile lookup.
 */
export async function authenticateRequest(
  authorizationHeader: string | undefined,
  verifyToken: VerifyToken,
  fetchProfile: FetchProfile,
): Promise<AuthContext | null> {
  if (!authorizationHeader?.startsWith('Bearer ')) {
    return null;
  }

  const token = authorizationHeader.slice('Bearer '.length).trim();
  if (!token) {
    return null;
  }

  const user = await verifyToken(token);
  if (!user) {
    return null;
  }

  const profile = await fetchProfile(user.id);
  return { user, profile };
}

export function isActivated(context: AuthContext): boolean {
  return context.profile?.activated === true;
}
