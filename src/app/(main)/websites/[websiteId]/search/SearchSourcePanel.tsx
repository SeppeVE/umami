import { Column, Grid, Text, useTheme } from '@umami/react-zen';
import { useCallback, useMemo } from 'react';
import { BarChart } from '@/components/charts/BarChart';
import { Panel } from '@/components/common/Panel';
import { useDateRange, useLocale, useTimezone } from '@/components/hooks';
import { MetricCard } from '@/components/metrics/MetricCard';
import { MetricsBar } from '@/components/metrics/MetricsBar';
import { renderDateLabels } from '@/lib/charts';
import { getThemeColors } from '@/lib/colors';
import { generateTimeSeries } from '@/lib/date';
import { formatLongNumber } from '@/lib/format';
import type { SearchSourceResult } from '@/lib/search/types';
import { SearchTable } from './SearchTable';

const formatPercent = (n: number) => `${(n * 100).toFixed(1)}%`;
const formatPosition = (n: number) => n.toFixed(1);

export function SearchSourcePanel({
  title,
  data,
  setup,
  showPosition = false,
}: {
  title: string;
  data: SearchSourceResult;
  setup: string;
  showPosition?: boolean;
}) {
  const { timezone } = useTimezone();
  const {
    dateRange: { startDate, endDate },
  } = useDateRange({ timezone });
  const { theme } = useTheme();
  const { locale, dateLocale } = useLocale();
  const { colors } = useMemo(() => getThemeColors(theme), [theme]);

  const chartData: any = useMemo(() => {
    if (!data?.daily) return;

    const series = (key: 'clicks' | 'impressions') =>
      generateTimeSeries(
        data.daily.map(row => ({ x: row.x, y: row[key] })),
        startDate,
        endDate,
        'day',
        dateLocale,
      );

    return {
      __id: Date.now(),
      datasets: [
        {
          type: 'bar',
          label: 'Clicks',
          data: series('clicks'),
          borderWidth: 1,
          barPercentage: 0.9,
          categoryPercentage: 0.9,
          ...colors.chart.visitors,
          order: 1,
        },
        {
          type: 'bar',
          label: 'Impressions',
          data: series('impressions'),
          borderWidth: 1,
          barPercentage: 0.9,
          categoryPercentage: 0.9,
          ...colors.chart.views,
          order: 2,
        },
      ],
    };
  }, [data, startDate, endDate, colors, dateLocale]);

  const renderXLabel = useCallback(renderDateLabels('day', locale), [locale]);

  if (!data.configured || data.error) {
    return (
      <Panel title={title}>
        <Text color="muted">{data.error ?? setup}</Text>
      </Panel>
    );
  }

  const { totals, queries = [], pages = [] } = data;

  return (
    <Panel title={title} description={data.site}>
      <Column gap="6">
        <MetricsBar>
          <MetricCard label="Clicks" value={totals.clicks} formatValue={formatLongNumber} />
          <MetricCard
            label="Impressions"
            value={totals.impressions}
            formatValue={formatLongNumber}
          />
          <MetricCard label="CTR" value={totals.ctr} formatValue={formatPercent} />
          {showPosition && totals.position !== null && (
            <MetricCard
              label="Avg. position"
              value={totals.position}
              formatValue={formatPosition}
            />
          )}
        </MetricsBar>
        <Column width="100%">
          <BarChart
            chartData={chartData}
            unit="day"
            minDate={startDate}
            maxDate={endDate}
            renderXLabel={renderXLabel}
            height="300px"
          />
        </Column>
        <Grid columns={{ base: '1fr', lg: '1fr 1fr' }} gap="6">
          <SearchTable title="Queries" data={queries} showPosition={showPosition} />
          <SearchTable title="Pages" data={pages} showPosition={showPosition} isUrl />
        </Grid>
      </Column>
    </Panel>
  );
}
