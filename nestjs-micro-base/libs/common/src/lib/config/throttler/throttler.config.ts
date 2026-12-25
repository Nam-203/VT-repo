export const throttlerConfig = [
  {
    ttl: 60_000,
    limit: Number(process.env.THROTTLE_LIMIT ?? 300),
  },
];
