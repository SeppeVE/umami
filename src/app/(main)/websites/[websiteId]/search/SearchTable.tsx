import { Column, DataColumn, DataTable, Text } from '@umami/react-zen';
import { Empty } from '@/components/common/Empty';
import { formatLongNumber } from '@/lib/format';
import type { SearchItemRow } from '@/lib/search/types';

function shortenUrl(url: string) {
  try {
    const { pathname, search } = new URL(url);
    return `${pathname}${search}`;
  } catch {
    return url;
  }
}

export function SearchTable({
  title,
  data,
  showPosition,
  isUrl,
}: {
  title: string;
  data: SearchItemRow[];
  showPosition?: boolean;
  isUrl?: boolean;
}) {
  return (
    <Column gap="3" minWidth="0">
      <Text weight="bold">{title}</Text>
      {data.length === 0 ? (
        <Empty />
      ) : (
        <DataTable data={data}>
          <DataColumn id="label" label={isUrl ? 'Page' : 'Query'}>
            {(row: SearchItemRow) =>
              isUrl ? (
                <a href={row.label} target="_blank" rel="noreferrer noopener" title={row.label}>
                  {shortenUrl(row.label)}
                </a>
              ) : (
                <Text truncate title={row.label}>
                  {row.label}
                </Text>
              )
            }
          </DataColumn>
          <DataColumn id="clicks" label="Clicks" align="end" width="80px">
            {(row: SearchItemRow) => formatLongNumber(row.clicks)}
          </DataColumn>
          <DataColumn id="impressions" label="Impr." align="end" width="80px">
            {(row: SearchItemRow) => formatLongNumber(row.impressions)}
          </DataColumn>
          {showPosition && (
            <DataColumn id="position" label="Pos." align="end" width="60px">
              {(row: SearchItemRow) => row.position?.toFixed(1) ?? '-'}
            </DataColumn>
          )}
        </DataTable>
      )}
    </Column>
  );
}
