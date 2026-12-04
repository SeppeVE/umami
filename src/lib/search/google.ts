import { createSign } from 'node:crypto';
import type { SearchItemRow, SearchRange, SearchSourceResult } from './types';
import { cached, errorMessage, normalizeHost } from './utils';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const API_URL = 'https://www.googleapis.com/webmasters/v3';
const SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';
const ROW_LIMIT = 50;

interface ServiceAccount {
  client_email: string;
  private_key: string;
}

let token: { value: string; expires: number } | null = null;

/**
 * Reads the service account key from GOOGLE_SEARCH_CONSOLE_CREDENTIALS.
 * Accepts the raw JSON key file contents or the same JSON base64-encoded.
 */
function getCredentials(): ServiceAccount | null {
  const raw = process.env.GOOGLE_SEARCH_CONSOLE_CREDENTIALS?.trim();

  if (!raw) {
    return null;
  }

  const text = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
  const json = JSON.parse(text);

  if (!json.client_email || !json.private_key) {
    throw new Error('GOOGLE_SEARCH_CONSOLE_CREDENTIALS is missing client_email or private_key.');
  }

  return {
    client_email: json.client_email,
    private_key: String(json.private_key).replace(/\\n/g, '\n'),
  };
}

function base64url(input: string | Buffer) {
  return Buffer.from(input).toString('base64url');
}

async function getAccessToken(credentials: ServiceAccount) {
  if (token && token.expires > Date.now() + 60_000) {
    return token.value;
  }

  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = base64url(
    JSON.stringify({
      iss: credentials.client_email,
      scope: SCOPE,
      aud: TOKEN_URL,
      iat: now,
      exp: now + 3600,
    }),
  );
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${claims}`);
  let signature: string;

  try {
    signature = signer.sign(credentials.private_key).toString('base64url');
  } catch {
    throw new Error(
      'Could not read private_key in GOOGLE_SEARCH_CONSOLE_CREDENTIALS. Paste the whole JSON key file, or base64-encode it.',
    );
  }

  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${header}.${claims}.${signature}`,
    }),
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok || !data.access_token) {
    throw new Error(
      `Google sign-in failed: ${data.error_description || data.error || res.statusText}`,
    );
  }

  token = { value: data.access_token, expires: Date.now() + (data.expires_in ?? 3600) * 1000 };

  return token.value;
}

async function request(accessToken: string, path: string, body?: unknown) {
  const res = await fetch(`${API_URL}${path}`, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(`Search Console: ${data?.error?.message || res.statusText}`);
  }

  return data;
}

/** Picks the Search Console property for a domain, preferring a Domain property. */
async function resolveSite(accessToken: string, domain: string) {
  const override = process.env.GOOGLE_SEARCH_CONSOLE_SITE?.trim();

  if (override) {
    return override;
  }

  const host = normalizeHost(domain);
  const { siteEntry = [] } = await cached(`google:sites`, () => request(accessToken, '/sites'));
  const matches = siteEntry
    .filter(
      ({ siteUrl, permissionLevel }) =>
        permissionLevel !== 'siteUnverifiedUser' && normalizeHost(siteUrl) === host,
    )
    .map(({ siteUrl }) => siteUrl as string);

  return matches.find(url => url.startsWith('sc-domain:')) ?? matches[0] ?? null;
}

function toRows(rows: any[] = []): SearchItemRow[] {
  return rows.map(({ keys, clicks, impressions, ctr, position }) => ({
    label: keys?.[0] ?? '',
    clicks,
    impressions,
    ctr,
    position,
  }));
}

export async function getGoogleSearchData(
  domain: string,
  range: SearchRange,
): Promise<SearchSourceResult> {
  let credentials: ServiceAccount | null;

  try {
    credentials = getCredentials();
  } catch (e) {
    return { configured: true, error: errorMessage(e) };
  }

  if (!credentials) {
    return { configured: false };
  }

  try {
    const accessToken = await getAccessToken(credentials);
    const site = await resolveSite(accessToken, domain);

    if (!site) {
      return {
        configured: true,
        error: `No Search Console property found for ${domain}. Add ${credentials.client_email} as a user on the property, or set GOOGLE_SEARCH_CONSOLE_SITE.`,
      };
    }

    return await cached(`google:${site}:${range.startDate}:${range.endDate}`, async () => {
      const path = `/sites/${encodeURIComponent(site)}/searchAnalytics/query`;
      const query = (dimensions: string[], rowLimit = ROW_LIMIT) =>
        request(accessToken, path, {
          startDate: range.startDate,
          endDate: range.endDate,
          dimensions,
          rowLimit,
          type: 'web',
        });

      const [totals, daily, queries, pages] = await Promise.all([
        query([], 1),
        query(['date'], 1000),
        query(['query']),
        query(['page']),
      ]);

      const total = totals.rows?.[0];

      return {
        configured: true,
        site,
        totals: {
          clicks: total?.clicks ?? 0,
          impressions: total?.impressions ?? 0,
          ctr: total?.ctr ?? 0,
          position: total?.position ?? null,
        },
        daily: (daily.rows ?? []).map(({ keys, clicks, impressions }) => ({
          x: keys[0],
          clicks,
          impressions,
        })),
        queries: toRows(queries.rows),
        pages: toRows(pages.rows),
      };
    });
  } catch (e) {
    return { configured: true, error: errorMessage(e) };
  }
}
