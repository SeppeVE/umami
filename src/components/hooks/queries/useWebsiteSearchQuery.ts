import { useDateParameters } from '@/components/hooks/useDateParameters';
import type { SearchSourceResult } from '@/lib/search/types';
import { useApi } from '../useApi';

export interface WebsiteSearchData {
  google: SearchSourceResult;
  bing: SearchSourceResult;
}

export function useWebsiteSearchQuery(websiteId: string) {
  const { get, useQuery } = useApi();
  const { startAt, endAt } = useDateParameters();

  return useQuery<WebsiteSearchData>({
    queryKey: ['websites:search', { websiteId, startAt, endAt }],
    queryFn: () => get(`/websites/${websiteId}/search`, { startAt, endAt }),
    enabled: !!websiteId,
    staleTime: 10 * 60 * 1000,
  });
}
