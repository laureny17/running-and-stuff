import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from './app.js';

/**
 * app.inject() (used everywhere else) doesn't reproduce fastify's real HTTP body-parsing
 * behavior - specifically, it never triggered FST_ERR_CTP_EMPTY_JSON_BODY for a bodyless
 * request that still declares `content-type: application/json`, which is exactly the shape
 * the frontend was sending for every join/leave/delete-entry call. That 400 (before auth even
 * ran) went undetected through every other test in this repo. This file listens on a real port
 * and uses real fetch so this class of bug can't hide behind inject() again.
 */
describe('real HTTP (not app.inject)', () => {
  const app = buildApp({ verifyToken: async () => null });
  let baseUrl: string;

  beforeAll(async () => {
    const address = await app.listen({ port: 0, host: '127.0.0.1' });
    baseUrl = address;
  });

  afterAll(async () => {
    await app.close();
  });

  it('does not reject a bodyless POST with an empty-JSON-body error before auth runs', async () => {
    const res = await fetch(`${baseUrl}/categories/00000000-0000-0000-0000-000000000000/membership`, {
      method: 'POST',
      headers: { authorization: 'Bearer whatever' },
    });
    // must fail on auth (401), never on body parsing (400) - a bodyless request has no body
    // to be empty about.
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'unauthenticated' });
  });

  it('tolerates the exact buggy request the frontend used to send: content-type set with no body', async () => {
    // this is the literal shape of the bug: content-type: application/json declared on a
    // bodyless POST. Without the custom content-type parser in app.ts, fastify's default json
    // parser throws FST_ERR_CTP_EMPTY_JSON_BODY here before auth ever runs.
    const res = await fetch(`${baseUrl}/categories/00000000-0000-0000-0000-000000000000/membership`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer whatever' },
    });
    expect(res.status).toBe(401);
  });

  it('still parses a real JSON body correctly on the same kind of route', async () => {
    const res = await fetch(`${baseUrl}/categories`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer whatever' },
      body: JSON.stringify({ name: 'x', visibility: 'private', inputType: 'boolean' }),
    });
    expect(res.status).toBe(401);
  });
});
