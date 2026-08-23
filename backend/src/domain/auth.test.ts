import { describe, expect, it, vi } from 'vitest';
import { authenticateRequest, isActivated, type AuthContext } from './auth.js';
import type { Profile } from './profiles.js';

const activeProfile: Profile = {
  id: 'user-1',
  displayName: 'lauren',
  activated: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const inactiveProfile: Profile = { ...activeProfile, activated: false };

describe('authenticateRequest', () => {
  it('returns null when the authorization header is missing', async () => {
    const result = await authenticateRequest(undefined, vi.fn(), vi.fn());
    expect(result).toBeNull();
  });

  it('returns null when the header is not a bearer token', async () => {
    const result = await authenticateRequest('Basic abc123', vi.fn(), vi.fn());
    expect(result).toBeNull();
  });

  it('returns null when the bearer token is empty', async () => {
    const result = await authenticateRequest('Bearer   ', vi.fn(), vi.fn());
    expect(result).toBeNull();
  });

  it('returns null when the token fails verification', async () => {
    const verifyToken = vi.fn().mockResolvedValue(null);
    const fetchProfile = vi.fn();
    const result = await authenticateRequest('Bearer bad-token', verifyToken, fetchProfile);

    expect(result).toBeNull();
    expect(verifyToken).toHaveBeenCalledWith('bad-token');
    expect(fetchProfile).not.toHaveBeenCalled();
  });

  it('returns the auth context with a null profile when the profile lookup finds nothing', async () => {
    const verifyToken = vi.fn().mockResolvedValue({ id: 'user-1', email: 'a@test.com' });
    const fetchProfile = vi.fn().mockResolvedValue(null);
    const result = await authenticateRequest('Bearer good-token', verifyToken, fetchProfile);

    expect(result).toEqual({ user: { id: 'user-1', email: 'a@test.com' }, profile: null });
  });

  it('returns the auth context with the profile when verification succeeds', async () => {
    const verifyToken = vi.fn().mockResolvedValue({ id: 'user-1', email: 'a@test.com' });
    const fetchProfile = vi.fn().mockResolvedValue(activeProfile);
    const result = await authenticateRequest('Bearer good-token', verifyToken, fetchProfile);

    expect(result).toEqual({ user: { id: 'user-1', email: 'a@test.com' }, profile: activeProfile });
  });
});

describe('isActivated', () => {
  it('is false when there is no profile', () => {
    const context: AuthContext = { user: { id: 'user-1', email: null }, profile: null };
    expect(isActivated(context)).toBe(false);
  });

  it('is false when the profile is not activated', () => {
    const context: AuthContext = { user: { id: 'user-1', email: null }, profile: inactiveProfile };
    expect(isActivated(context)).toBe(false);
  });

  it('is true when the profile is activated', () => {
    const context: AuthContext = { user: { id: 'user-1', email: null }, profile: activeProfile };
    expect(isActivated(context)).toBe(true);
  });
});
