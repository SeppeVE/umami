import { generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBingSearchData } from './bing';
import { getGoogleSearchData } from './google';
import { normalizeHost } from './utils';

const range = { startDate: '2026-11-01', endDate: '2026-11-30' };
const date = (iso: string) => `/Date(${Date.parse(iso)})/`;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('normalizeHost', () => {
  it('matches domain properties, URL prefixes and bare domains', () => {
    expect(normalizeHost('sc-domain:mixtapemaker.com')).toBe('mixtapemaker.com');
    expect(normalizeHost('https://www.mixtapemaker.com/')).toBe('mixtapemaker.com');
    expect(normalizeHost('mixtapemaker.com')).toBe('mixtapemaker.com');
  });
});

describe('getBingSearchData', () => {
  it('reports not configured without an API key', async () => {
    vi.stubEnv('BING_WEBMASTER_API_KEY', '');
    expect(await getBingSearchData('example.com', range)).toEqual({ configured: false });
  });

  it('finds the site and sums data inside the range', async () => {
    vi.stubEnv('BING_WEBMASTER_API_KEY', 'key');
    const responses: Record<string, unknown> = {
      GetUserSites: [{ Url: 'https://www.example.com/', IsVerified: true }],
      GetRankAndTrafficStats: [
        { Date: date('2026-10-15T00:00:00Z'), Clicks: 100, Impressions: 1000 },
        { Date: date('2026-11-02T00:00:00Z'), Clicks: 3, Impressions: 40 },
        { Date: date('2026-11-03T00:00:00Z'), Clicks: 1, Impressions: 60 },
      ],
      GetQueryStats: [
        { Date: date('2026-11-02T00:00:00Z'), Query: 'mixtape', Clicks: 2, Impressions: 30 },
        { Date: date('2026-11-09T00:00:00Z'), Query: 'mixtape', Clicks: 1, Impressions: 20 },
        { Date: date('2026-09-01T00:00:00Z'), Query: 'old', Clicks: 9, Impressions: 90 },
      ],
      GetPageStats: [],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const method = new URL(url).pathname.split('/').pop();
        return new Response(JSON.stringify({ d: responses[method] }));
      }),
    );

    const result = await getBingSearchData('example.com', range);

    expect(result.site).toBe('https://www.example.com/');
    expect(result.totals).toEqual({ clicks: 4, impressions: 100, ctr: 0.04, position: null });
    expect(result.daily).toHaveLength(2);
    expect(result.queries).toEqual([
      { label: 'mixtape', clicks: 3, impressions: 50, ctr: 0.06, position: null },
    ]);
  });
});

describe('getGoogleSearchData', () => {
  it('reports not configured without credentials', async () => {
    vi.stubEnv('GOOGLE_SEARCH_CONSOLE_CREDENTIALS', '');
    expect(await getGoogleSearchData('example.com', range)).toEqual({ configured: false });
  });

  it('returns an error for malformed credentials', async () => {
    vi.stubEnv('GOOGLE_SEARCH_CONSOLE_CREDENTIALS', '{"client_email":"x"}');
    const result = await getGoogleSearchData('example.com', range);
    expect(result.configured).toBe(true);
    expect(result.error).toMatch(/private_key/);
  });

  it('signs in with the service account and queries the domain property', async () => {
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    vi.stubEnv(
      'GOOGLE_SEARCH_CONSOLE_CREDENTIALS',
      Buffer.from(
        JSON.stringify({
          client_email: 'svc@project.iam.gserviceaccount.com',
          private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
        }),
      ).toString('base64'),
    );
    const bodies: any[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.includes('oauth2')) {
          return new Response(JSON.stringify({ access_token: 'token', expires_in: 3600 }));
        }
        if (url.endsWith('/sites')) {
          return new Response(
            JSON.stringify({
              siteEntry: [
                { siteUrl: 'https://example.com/', permissionLevel: 'siteFullUser' },
                { siteUrl: 'sc-domain:example.com', permissionLevel: 'siteFullUser' },
              ],
            }),
          );
        }
        const body = JSON.parse(String(init?.body));
        bodies.push({ url, body });
        const dimension = body.dimensions[0];
        return new Response(
          JSON.stringify({
            rows: [
              {
                keys: dimension ? [dimension === 'date' ? '2026-11-02' : 'mixtape'] : undefined,
                clicks: 5,
                impressions: 50,
                ctr: 0.1,
                position: 4.2,
              },
            ],
          }),
        );
      }),
    );

    const result = await getGoogleSearchData('example.com', range);

    expect(result.error).toBeUndefined();
    expect(result.site).toBe('sc-domain:example.com');
    expect(result.totals).toEqual({ clicks: 5, impressions: 50, ctr: 0.1, position: 4.2 });
    expect(result.daily).toEqual([{ x: '2026-11-02', clicks: 5, impressions: 50 }]);
    expect(result.queries?.[0].label).toBe('mixtape');
    expect(bodies[0].url).toContain(encodeURIComponent('sc-domain:example.com'));
    expect(bodies[0].body.startDate).toBe('2026-11-01');
  });
});
