/**
 * Structured logging redaction paths aligned with docs/security/threat-model.md.
 * Never log credentials, OTPs, tokens, secrets, or private message content.
 */
export const PINO_REDACT_PATHS: readonly string[] = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-csrf-token"]',
  'res.headers["set-cookie"]',
  '*.password',
  '*.currentPassword',
  '*.newPassword',
  '*.comfirmPassword',
  '*.otp',
  '*.code',
  '*.twoFactorSecret',
  '*.twoFactorCode',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.idToken',
  '*.livekitToken',
  '*.secret',
  '*.apiKey',
  '*.content',
  'req.body.encryptedPayload',
];
