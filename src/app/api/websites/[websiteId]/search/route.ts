import { getQueryFilters, parseRequest } from '@/lib/request';
import { json, unauthorized } from '@/lib/response';
import { withDateRange } from '@/lib/schema';
import { getBingSearchData, getGoogleSearchData, toDateString } from '@/lib/search';
import { canViewWebsite } from '@/permissions';
import { getWebsite } from '@/queries/prisma';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ websiteId: string }> },
) {
  const { auth, query, error } = await parseRequest(request, withDateRange());

  if (error) {
    return error();
  }

  const { websiteId } = await params;

  // Logged-in users only: search data is not exposed through share links.
  if (!auth?.user || !(await canViewWebsite(auth, websiteId))) {
    return unauthorized();
  }

  const website = await getWebsite(websiteId);
  const { startDate, endDate } = await getQueryFilters(query, websiteId);
  const range = { startDate: toDateString(startDate), endDate: toDateString(endDate) };

  if (!website?.domain) {
    const missing = { configured: true, error: 'This website has no domain set.' };
    return json({ google: missing, bing: missing });
  }

  const [google, bing] = await Promise.all([
    getGoogleSearchData(website.domain, range),
    getBingSearchData(website.domain, range),
  ]);

  return json({ google, bing });
}
