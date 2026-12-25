'use client';

import { RouteErrorView } from '@/components/feedback/RouteErrorView';

export default function MainError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <RouteErrorView error={error} reset={reset} />;
}
