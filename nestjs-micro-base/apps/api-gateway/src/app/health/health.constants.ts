export const HEALTH_CHECK_TIMEOUT_MS = 2000;

export const DOWNSTREAM_SERVICES = [
  {
    name: 'auth-service',
    host: process.env.AUTH_SERVICE_HOST ?? 'localhost',
    port: parseInt(process.env.AUTH_SERVICE_PORT ?? '3001', 10),
  },
  {
    name: 'social-service',
    host: process.env.SOCIAL_SERVICE_HOST ?? 'localhost',
    port: parseInt(process.env.SOCIAL_SERVICE_PORT ?? '3002', 10),
  },
  {
    name: 'realtime-service',
    host: process.env.REALTIME_SERVICE_HOST ?? 'localhost',
    port: parseInt(process.env.REALTIME_SERVICE_PORT ?? '3004', 10),
  },
  {
    name: 'worker-service',
    host: process.env.WORKER_SERVICE_HOST ?? 'localhost',
    port: parseInt(process.env.WORKER_HTTP_PORT ?? '3105', 10),
  },
] as const;
