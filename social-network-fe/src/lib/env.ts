import { z } from 'zod';

const clientEnvSchema = z.object({
  NEXT_PUBLIC_API_URL: z.string().min(1).default('/api/v1'),
  NEXT_PUBLIC_WS_URL: z.string().url().default('http://localhost:3003'),
  NEXT_PUBLIC_SITE_URL: z.string().url().default('http://localhost:3100'),
  NEXT_PUBLIC_MEDIA_CDN_URL: z.string().url().optional().or(z.literal('')),
  NEXT_PUBLIC_UI_REVIEW_MODE: z.string().optional(),
});

const parsed = clientEnvSchema.safeParse({
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL,
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_MEDIA_CDN_URL: process.env.NEXT_PUBLIC_MEDIA_CDN_URL,
  NEXT_PUBLIC_UI_REVIEW_MODE: process.env.NEXT_PUBLIC_UI_REVIEW_MODE,
});

if (!parsed.success) {
  console.error(
    'Invalid client environment variables:',
    parsed.error.flatten().fieldErrors
  );
  throw new Error('Invalid client environment variables. Check .env configuration.');
}

export const clientEnv = parsed.data;

/**
 * UI review bypass is strictly limited to local development builds.
 * In production builds (`NODE_ENV === 'production'`), this is ALWAYS `false`.
 */
export const isUiReviewMode =
  process.env.NODE_ENV === 'development' &&
  clientEnv.NEXT_PUBLIC_UI_REVIEW_MODE === 'true';
