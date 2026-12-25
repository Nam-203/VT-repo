'use client';

import * as React from 'react';
import { Provider } from 'react-redux';
import { QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { bindClientStore, makeStore } from '@/store';
import { getQueryClient } from '@/lib/query/get-query-client';
import { RealtimeProvider } from '@/providers/RealtimeProvider';
import { Toaster } from '@/components/ui/Toaster';
import { CallOverlay } from '@/components/call/CallOverlay';
import { WebVitalsReporter } from '@/components/observability/WebVitalsReporter';

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [store] = React.useState(() => {
    const created = makeStore();
    if (typeof window !== 'undefined') {
      bindClientStore(created);
    }
    return created;
  });

  React.useEffect(() => {
    bindClientStore(store);
  }, [store]);

  const queryClient = getQueryClient();

  return (
    <Provider store={store}>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <RealtimeProvider>
            {children}
            <Toaster />
            <CallOverlay />
            <WebVitalsReporter />
          </RealtimeProvider>
        </QueryClientProvider>
      </MotionConfig>
    </Provider>
  );
}
