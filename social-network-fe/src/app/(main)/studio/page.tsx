import type { Metadata } from 'next';
import { CreatorStudioClient } from '../_components/CreatorStudioClient';

export const metadata: Metadata = {
  title: 'Creator Studio',
};

export default function StudioPage() {
  return <CreatorStudioClient />;
}
