import type { SearchItemRow, SearchRange, SearchSourceResult } from './types';
import { cached, errorMessage, normalizeHost, toDateString } from './utils';

const API_URL = 'https://ssl.bing.com/webmaster/api.svc/json';
const ROW_LIMIT = 50;
const DAY = 24 * 60 * 60 * 1000;

async function request(method: string, params: Record<string, string> = {}) {
  const apiKey = process.env.BING_WEBMASTER_API_KEY?.trim();
  const url = `${API_URL}/${method}?${new URLSearchParams({ ...params, apikey: apiKey })}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(`Bing Webmaster: ${data?.Message || res.statusText}`);
  }

  return data?.d ?? [];
}

/** Bing returns dates as "/Date(1700000000000)/" or "/Date(1700000000000-0800)/". */
function parseBingDate(value: string) {
  const match = /\/Date\((-?\d+)/.exec(value ?? '');

  return match ? new Date(Number(match[1])) : new Date(value);
}

async function resolveSite(domain: string) {
  const override = process.env.BING_WEBMASTER_SITE_URL?.trim();

  if (override) {
    return override;
  }

  const host = normalizeHost(domain);
  const sites = await cached('bing:sites', () => request('GetUserSites'));
  const site = sites.find(({ Url, IsVerified }) => IsVerified && normalizeHost(Url) === host);

  return (site?.Url as string) ?? null;
}

/**
 * Query and page stats come back as weekly buckets for roughly the last six months,
 * with no date parameters, so we filter and sum them ourselves.
 */
function aggregate(rows: any[], start: number, end: number): SearchItemRow[] {
  const map = new Map<string, { clicks: number; impressions: number }>();

  for (const row of rows) {
    const date = +parseBingDate(row.Date);

    if (date < start - 6 * DAY || date > end) continue;

    const item = map.get(row.Query) ?? { clicks: 0, impressions: 0 };
    item.clicks += row.Clicks ?? 0;
    item.impressions += row.Impressions ?? 0;
    map.set(row.Query, item);
  }

  return [...map.entries()]
    .map(([label, { clicks, impressions }]) => ({
      label,
      clicks,
      impressions,
      ctr: impressions ? clicks / impressions : 0,
      position: null,
    }))
    .sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions)
    .slice(0, ROW_LIMIT);
}

export async function getBingSearchData(
  domain: string,
  range: SearchRange,
): Promise<SearchSourceResult> {
  if (!process.env.BING_WEBMASTER_API_KEY?.trim()) {
    return { configured: false };
  }

  try {
    const site = await resolveSite(domain);

    if (!site) {
      return {
        configured: true,
        error: `No verified Bing Webmaster site found for ${domain}. Check the site is verified for the account that owns the API key, or set BING_WEBMASTER_SITE_URL.`,
      };
    }

    const start = Date.parse(`${range.startDate}T00:00:00Z`);
    const end = Date.parse(`${range.endDate}T23:59:59Z`);

    // The raw Bing data doesn't depend on the range, so cache it per site.
    const [traffic, queries, pages] = await cached(`bing:${site}`, () =>
      Promise.all([
        request('GetRankAndTrafficStats', { siteUrl: site }),
        request('GetQueryStats', { siteUrl: site }),
        request('GetPageStats', { siteUrl: site }),
      ]),
    );

    const daily = traffic
      .map(({ Date: date, Clicks, Impressions }) => ({
        date: parseBingDate(date),
        clicks: Clicks ?? 0,
        impressions: Impressions ?? 0,
      }))
      .filter(({ date }) => +date >= start && +date <= end)
      .map(({ date, clicks, impressions }) => ({ x: toDateString(date), clicks, impressions }));

    const clicks = daily.reduce((sum, { clicks }) => sum + clicks, 0);
    const impressions = daily.reduce((sum, { impressions }) => sum + impressions, 0);

    return {
      configured: true,
      site,
      totals: {
        clicks,
        impressions,
        ctr: impressions ? clicks / impressions : 0,
        position: null,
      },
      daily,
      queries: aggregate(queries, start, end),
      pages: aggregate(pages, start, end),
    };
  } catch (e) {
    return { configured: true, error: errorMessage(e) };
  }
}
