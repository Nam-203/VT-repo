import { Suspense } from 'react';
import { ExploreClient } from '../_components/ExploreClient';

export const metadata = { title: 'Khám phá' };

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="h-48 animate-pulse rounded-2xl bg-[var(--bg-surface)]" />}>
      <ExploreClient />
    </Suspense>
  );
}
