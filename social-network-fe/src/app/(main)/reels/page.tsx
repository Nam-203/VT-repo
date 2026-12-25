import type { Metadata } from 'next';
import { ReelsClient } from '../_components/ReelsClient';

export const metadata: Metadata = { title: 'Reels' };

export default function ReelsPage() {
  return <ReelsClient />;
}
