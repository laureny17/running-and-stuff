import { describe, expect, it } from 'vitest';
import type { Kysely } from 'kysely';
import { buildApp } from '../app.js';
import type { Database } from '../db/schema.js';
import type { VerifyToken } from '../domain/auth.js';

interface FakeProfileRow {
  id: string;
  display_name: string;
  activated: boolean;
  created_at: Date;
  updated_at: Date;
}

function fakeDb(initialProfile: FakeProfileRow | null): Kysely<Database> {
  let profile = initialProfile;

  const chain = {
    selectAll: () => chain,
    where: () => chain,
    executeTakeFirst: async () => profile,
    set: (values: Partial<FakeProfileRow>) => {
      if (profile) {
        profile = { ...profile, ...values };
      }
      return chain;
    },
    returningAll: () => chain,
    executeTakeFirstOrThrow: async () => {
      if (!profile) throw new Error('not found');
      return profile;
    },
  };

  return {
    selectFrom: () => chain,
    updateTable: () => chain,
  } as unknown as Kysely<Database>;
}

const verifyValidToken: VerifyToken = async (token) =>
  token === 'valid-token' ? { id: 'user-1', email: 'lauren@test.com' } : null;

describe('GET /profile', () => {
  it('rejects a request with no authorization header', async () => {
    const app = buildApp({ db: fakeDb(null), verifyToken: verifyValidToken });
    const response = await app.inject({ method: 'GET', url: '/profile' });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it('rejects a request with an invalid token', async () => {
    const app = buildApp({ db: fakeDb(null), verifyToken: verifyValidToken });
    const response = await app.inject({
      method: 'GET',
      url: '/profile',
      headers: { authorization: 'Bearer nope' },
    });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it('returns the profile (including inactive status) for a valid token', async () => {
    const app = buildApp({
      db: fakeDb({
        id: 'user-1',
        display_name: 'lauren',
        activated: false,
        created_at: new Date('2026-01-01'),
        updated_at: new Date('2026-01-01'),
      }),
      verifyToken: verifyValidToken,
    });
    const response = await app.inject({
      method: 'GET',
      url: '/profile',
      headers: { authorization: 'Bearer valid-token' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().profile).toMatchObject({ displayName: 'lauren', activated: false });
    await app.close();
  });
});

describe('PATCH /profile', () => {
  it('rejects an unauthenticated request', async () => {
    const app = buildApp({ db: fakeDb(null), verifyToken: verifyValidToken });
    const response = await app.inject({
      method: 'PATCH',
      url: '/profile',
      payload: { displayName: 'new name' },
    });
    expect(response.statusCode).toBe(401);
    await app.close();
  });

  it('rejects a display name over 20 characters', async () => {
    const app = buildApp({
      db: fakeDb({
        id: 'user-1',
        display_name: 'lauren',
        activated: true,
        created_at: new Date(),
        updated_at: new Date(),
      }),
      verifyToken: verifyValidToken,
    });
    const response = await app.inject({
      method: 'PATCH',
      url: '/profile',
      headers: { authorization: 'Bearer valid-token' },
      payload: { displayName: 'this display name is way too long' },
    });
    expect(response.statusCode).toBe(400);
    await app.close();
  });

  it('updates the display name for an authenticated user, activated or not', async () => {
    const app = buildApp({
      db: fakeDb({
        id: 'user-1',
        display_name: 'lauren',
        activated: false,
        created_at: new Date(),
        updated_at: new Date(),
      }),
      verifyToken: verifyValidToken,
    });
    const response = await app.inject({
      method: 'PATCH',
      url: '/profile',
      headers: { authorization: 'Bearer valid-token' },
      payload: { displayName: 'new name' },
    });
    expect(response.statusCode).toBe(200);
    expect(response.json().profile.displayName).toBe('new name');
    await app.close();
  });
});
