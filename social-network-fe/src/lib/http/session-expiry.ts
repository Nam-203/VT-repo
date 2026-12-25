export const REFRESH_BUFFER_MS = 60_000;

export function readCsrfToken(): string | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)csrfToken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function readSessionExp(): number | null {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(/(?:^|;\s*)sessionExp=([^;]+)/);
  if (!match) return null;
  const parsed = Number(decodeURIComponent(match[1]));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function isSessionExpiringSoon(bufferMs = REFRESH_BUFFER_MS): boolean {
  const expMs = readSessionExp();
  if (!expMs) return false;
  return expMs - Date.now() <= bufferMs;
}

export function clearClientSessionExp(): void {
  if (typeof document === 'undefined') return;
  document.cookie = 'sessionExp=; path=/; max-age=0; SameSite=Lax';
}
