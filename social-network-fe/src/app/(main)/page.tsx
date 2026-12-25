import type { Metadata } from 'next';
import { serverApiGet } from '@/lib/http/server-api';
import { DEFAULT_SYSTEM_SETTINGS, type PublicSystemSettings } from '@/types/contracts';
import { HomeFeedClient } from './_components/HomeFeedClient';

export const metadata: Metadata = {
  title: 'Bảng tin',
};

export default async function HomePage() {
  const config =
    (await serverApiGet<PublicSystemSettings>('/config/public', { revalidate: 60 })) ??
    DEFAULT_SYSTEM_SETTINGS;

  return <HomeFeedClient config={config} />;
}
