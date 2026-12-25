import 'server-only';
import { z } from 'zod';

const isProduction = process.env.NODE_ENV === 'production';
const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';

const serverEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  BACKEND_API_URL:
    isProduction && !isBuildPhase
      ? z.string().url('BACKEND_API_URL must be a valid URL in production')
      : z.string().url().default('http://localhost:3000'),
});

const parsed = serverEnvSchema.safeParse({
  NODE_ENV: process.env.NODE_ENV,
  BACKEND_API_URL: process.env.BACKEND_API_URL,
});

if (!parsed.success) {
  console.error(
    'Invalid server environment variables:',
    parsed.error.flatten().fieldErrors
  );
  throw new Error('Invalid server environment variables. Check BACKEND_API_URL.');
}

export const serverEnv = parsed.data;
