export interface SearchTotals {
  clicks: number;
  impressions: number;
  ctr: number;
  position: number | null;
}

export interface SearchDailyRow {
  x: string;
  clicks: number;
  impressions: number;
}

export interface SearchItemRow {
  label: string;
  clicks: number;
  impressions: number;
  ctr: number;
  position: number | null;
}

export interface SearchSourceResult {
  configured: boolean;
  site?: string;
  error?: string;
  totals?: SearchTotals;
  daily?: SearchDailyRow[];
  queries?: SearchItemRow[];
  pages?: SearchItemRow[];
}

export interface SearchRange {
  /** Inclusive, YYYY-MM-DD (UTC). */
  startDate: string;
  /** Inclusive, YYYY-MM-DD (UTC). */
  endDate: string;
}
