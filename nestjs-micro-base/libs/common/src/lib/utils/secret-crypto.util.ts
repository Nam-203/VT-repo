import * as crypto from 'node:crypto';

const PREFIX = 'enc:v1:';
const IV_LENGTH = 12;

function resolveKey(secretKey?: string): Buffer {
  const raw =
    secretKey?.trim() ||
    process.env.MFA_ENCRYPTION_KEY?.trim() ||
    process.env.JWT_ACCESS_TOKEN_SECRET?.trim() ||
    'dev-only-mfa-encryption-key';
  return crypto.createHash('sha256').update(raw).digest();
}

/**
 * Encrypts a sensitive secret at rest using AES-256-GCM.
 * Output format: `enc:v1:<iv_b64url>:<tag_b64url>:<cipher_b64url>`.
 */
export function encryptSecret(plain: string, secretKey?: string): string {
  if (!plain) return '';
  if (plain.startsWith(PREFIX)) return plain;
  const key = resolveKey(secretKey);
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

/**
 * Decrypts a secret encrypted by `encryptSecret`.
 * Legacy plaintext values without the `enc:v1:` prefix are returned as-is
 * for backward compatibility.
 */
export function decryptSecret(stored: string, secretKey?: string): string {
  if (!stored) return '';
  if (!stored.startsWith(PREFIX)) return stored;
  const parts = stored.slice(PREFIX.length).split(':');
  if (parts.length !== 3) return '';
  const [ivB64, tagB64, cipherB64] = parts;
  const key = resolveKey(secretKey);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivB64, 'base64url')
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherB64, 'base64url')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
