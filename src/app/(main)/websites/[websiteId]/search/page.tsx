import type { Metadata } from 'next';
import { SearchPage } from './SearchPage';

export default async function ({ params }: { params: Promise<{ websiteId: string }> }) {
  const { websiteId } = await params;

  return <SearchPage websiteId={websiteId} />;
}

export const metadata: Metadata = {
  title: 'Search',
};
