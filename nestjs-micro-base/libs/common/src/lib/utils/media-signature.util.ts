import { createHmac, timingSafeEqual } from 'node:crypto';

const MESSAGE_MEDIA_URL_REGEX =
  /^\/api\/v1\/media\/(?:files|stream)\/message\/([0-9a-f-]{36})\/([0-9a-f-]{36})(?:\.[a-z0-9]+)?(?:\?.*)?$/i;

function resolveMediaSigningKey(): string {
  const key =
    process.env.MEDIA_SIGNING_SECRET?.trim() ||
    process.env.JWT_ACCESS_TOKEN_SECRET?.trim();
  if (!key) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        '[media-signature] MEDIA_SIGNING_SECRET or JWT_ACCESS_TOKEN_SECRET must be set in production'
      );
    }
    return 'dev-media-signing-key';
  }
  return key;
}

/** Signs a local media object path with HMAC-SHA256 for short-lived private access. */
export function signMediaPath(
  objectPath: string,
  ttlSeconds = 3600
): { exp: string; sig: string } {
  const exp = String(Math.floor(Date.now() / 1000) + ttlSeconds);
  const sig = createHmac('sha256', resolveMediaSigningKey())
    .update(`${objectPath}:${exp}`)
    .digest('hex');
  return { exp, sig };
}

/** Constant-time verification of a signed media URL query pair (`exp`, `sig`). */
export function verifyMediaSignature(
  objectPath: string,
  exp?: string,
  sig?: string
): boolean {
  if (!exp || !sig) return false;
  const expSeconds = Number(exp);
  if (!Number.isFinite(expSeconds) || expSeconds < Math.floor(Date.now() / 1000)) {
    return false;
  }
  const expected = createHmac('sha256', resolveMediaSigningKey())
    .update(`${objectPath}:${exp}`)
    .digest('hex');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Extracts the canonical extension-less key (`message/<ownerId>/<stem>`) from a local
 * chat media URL so both `/files/.../stem.ext` and `/stream/.../stem` share one signature.
 */
export function extractCanonicalMessageMediaKey(url: string): string | null {
  const match = MESSAGE_MEDIA_URL_REGEX.exec(url);
  if (!match) return null;
  const [, ownerId, stem] = match;
  return `message/${ownerId.toLowerCase()}/${stem.toLowerCase()}`;
}

/** Appends short-lived HMAC query params (`?exp=...&sig=...`) to local chat media URLs. */
export function signMessageMediaUrl(url: string, ttlSeconds = 3600): string {
  const canonicalKey = extractCanonicalMessageMediaKey(url);
  if (!canonicalKey) return url;
  const baseUrl = url.split('?')[0];
  const { exp, sig } = signMediaPath(canonicalKey, ttlSeconds);
  return `${baseUrl}?exp=${exp}&sig=${sig}`;
}
