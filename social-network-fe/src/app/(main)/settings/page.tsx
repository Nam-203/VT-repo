import * as React from 'react';
import type { Metadata } from 'next';
import { Card } from '@/components/ui';
import { SettingsClient } from '../_components/SettingsClient';

export const metadata: Metadata = { title: 'Cài đặt' };

export default function SettingsPage() {
  return (
    <React.Suspense fallback={<Card className="h-40 animate-pulse rounded-2xl" />}>
      <SettingsClient />
    </React.Suspense>
  );
}
