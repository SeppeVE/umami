'use client';
import { Column } from '@umami/react-zen';
import { WebsiteControls } from '@/app/(main)/websites/[websiteId]/WebsiteControls';
import { LoadingPanel } from '@/components/common/LoadingPanel';
import { useMessages } from '@/components/hooks';
import { useWebsiteSearchQuery } from '@/components/hooks/queries/useWebsiteSearchQuery';
import { SearchSourcePanel } from './SearchSourcePanel';

export function SearchPage({ websiteId }: { websiteId: string }) {
  const { getErrorMessage } = useMessages();
  const { data, isLoading, error } = useWebsiteSearchQuery(websiteId);

  return (
    <Column gap="3">
      <WebsiteControls websiteId={websiteId} allowFilter={false} />
      <LoadingPanel
        data={data}
        isLoading={isLoading}
        error={getErrorMessage(error)}
        minHeight="400px"
      >
        {data && (
          <Column gap="3">
            <SearchSourcePanel
              title="Google Search"
              data={data.google}
              setup={GOOGLE_SETUP}
              showPosition
            />
            <SearchSourcePanel title="Bing" data={data.bing} setup={BING_SETUP} />
          </Column>
        )}
      </LoadingPanel>
    </Column>
  );
}

const GOOGLE_SETUP =
  'Not set up yet. Create a Google Cloud service account with the Search Console API enabled, add its email as a user on your Search Console property, and put its JSON key in the GOOGLE_SEARCH_CONSOLE_CREDENTIALS environment variable.';

const BING_SETUP =
  'Not set up yet. In Bing Webmaster Tools open Settings, then API access, generate an API key, and put it in the BING_WEBMASTER_API_KEY environment variable.';
