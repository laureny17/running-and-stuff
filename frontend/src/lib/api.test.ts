import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../env.js', () => ({
  env: { apiUrl: 'http://test-api', supabaseUrl: 'http://test.supabase.co', supabaseAnonKey: 'x' },
}));
vi.mock('./supabaseClient.js', () => ({
  supabase: { auth: { getSession: vi.fn().mockResolvedValue({ data: { session: null } }) } },
}));

const { joinCategory, updateProfile } = await import('./api.js');

function mockFetchOnce(response: Partial<Response>) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok: true,
    status: 204,
    json: async () => undefined,
    ...response,
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('api request()', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not send a content-type header for a bodyless request', async () => {
    // regression test: fastify's default JSON body parser throws
    // FST_ERR_CTP_EMPTY_JSON_BODY for a bodyless request that still declares
    // application/json - this broke join/leave/delete-entry with a 400 before auth even ran,
    // in production, over real HTTP - but not in any test, since app.inject() (used for every
    // backend HTTP test) doesn't reproduce fastify's real body-parsing behavior for this case.
    const fetchMock = mockFetchOnce({});
    await joinCategory('cat-1');

    const [, init] = fetchMock.mock.calls[0]!;
    const headers = init.headers as Record<string, string>;
    expect(headers['content-type']).toBeUndefined();
  });

  it('does send a content-type header for a request with a JSON body', async () => {
    const fetchMock = mockFetchOnce({ status: 200, json: async () => ({ profile: {} }) });
    await updateProfile('new name');

    const [, init] = fetchMock.mock.calls[0]!;
    const headers = init.headers as Record<string, string>;
    expect(headers['content-type']).toBe('application/json');
  });
});
