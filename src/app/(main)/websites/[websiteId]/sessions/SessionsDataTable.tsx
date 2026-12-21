import { Button, Icon, Text } from '@umami/react-zen';
import { DataGrid } from '@/components/common/DataGrid';
import { useMessages, useNavigation, useWebsiteSessionsQuery } from '@/components/hooks';
import { ListFilter } from '@/components/icons';
import { SessionsTable } from './SessionsTable';

export const SHORT_SESSION_SECONDS = 2;

function ShortSessionsToggle({ active }: { active: boolean }) {
  const { t, labels } = useMessages();
  const { router, updateParams } = useNavigation();

  const handlePress = () => {
    router.push(
      updateParams({
        minDuration: active ? undefined : SHORT_SESSION_SECONDS,
        page: 1,
      } as Record<string, number>),
    );
  };

  return (
    <Button variant={active ? 'primary' : 'outline'} onPress={handlePress}>
      <Icon>
        <ListFilter />
      </Icon>
      <Text>{t(labels.hideShortSessions, { seconds: SHORT_SESSION_SECONDS })}</Text>
    </Button>
  );
}

export function SessionsDataTable({ websiteId }: { websiteId: string }) {
  const { query, updateParams } = useNavigation();
  const hideShort = query.minDuration === String(SHORT_SESSION_SECONDS);
  const queryResult = useWebsiteSessionsQuery(
    websiteId,
    hideShort ? { minDuration: SHORT_SESSION_SECONDS } : undefined,
  );

  return (
    <DataGrid
      query={queryResult}
      allowPaging
      allowSearch
      renderActions={() => <ShortSessionsToggle active={hideShort} />}
    >
      {({ data }) => (
        <SessionsTable
          data={data}
          websiteId={websiteId}
          getSessionHref={row => updateParams({ session: row.id })}
        />
      )}
    </DataGrid>
  );
}
