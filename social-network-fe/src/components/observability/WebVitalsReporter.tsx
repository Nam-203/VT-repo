'use client';

import { useReportWebVitals } from 'next/web-vitals';

/**
 * Core Web Vitals reporter (LCP, INP, CLS, FCP, TTFB).
 * Logs metrics in development; wire to Sentry/OpenTelemetry/analytics endpoint in production.
 */
export function WebVitalsReporter() {
  useReportWebVitals((metric) => {
    if (process.env.NODE_ENV === 'development') {
      console.debug('[WebVitals]', metric.name, Math.round(metric.value), metric.rating);
    }
  });

  return null;
}
