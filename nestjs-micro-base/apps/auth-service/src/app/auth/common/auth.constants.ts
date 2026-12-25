/** Number of seconds an OTP is valid for (10 minutes) */
export const OTP_TTL_SECONDS = 10 * 60;

/** Number of seconds a short-lived change-password token is valid for (10 minutes) */
export const CHANGE_PASSWORD_TOKEN_TTL_SECONDS = 10 * 60;

/** Precomputed Argon2id hash (memoryCost: 19456, timeCost: 2, parallelism: 1) for timing parity when user is missing */
export const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$ywzn/c3tIok+Bmfz+NV+WQ$unDFjx9RhrvtCi2br1HIa44oJ68PJimQfaSerOLTdJo';

/** Maximum verification attempts per code/challenge before it is locked */
export const MAX_VERIFY_ATTEMPTS = 5;

/** Window in seconds after which a failed-attempt counter resets (15 minutes) */
export const ATTEMPT_WINDOW_SECONDS = 15 * 60;

/** Lifetime in seconds of a 2FA login challenge (5 minutes) */
export const TWO_FACTOR_CHALLENGE_TTL_SECONDS = 5 * 60;

/** A PIN is 4 to 6 digits */
export const PIN_PATTERN = /^\d{4,6}$/;

/** A TOTP code is exactly 6 digits */
export const TOTP_PATTERN = /^\d{6}$/;

export const ATTEMPT_SCOPE = {
  resetPassword: 'reset_password',
  twoFactorLogin: 'two_factor_login',
  twoFactorSetup: 'two_factor_setup',
  disable2fa: 'disable_2fa',
  activeAccount: 'active_account',
  changePassword: 'change_password',
} as const;

