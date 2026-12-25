export interface CursorPayload {
  createdAt: string;
  id: string;
  score?: number;
}

export interface CursorPageMeta {
  nextCursor: string | null;
  hasMore: boolean;
  limit: number;
}

export interface CursorPageResponse<T> {
  items: T[];
  meta: CursorPageMeta;
}

export function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeCursor(cursor: string | undefined | null): CursorPayload | null {
  if (!cursor || typeof cursor !== 'string') return null;
  try {
    const raw = Buffer.from(cursor, 'base64url').toString('utf8');
    const parsed = JSON.parse(raw) as Partial<CursorPayload>;
    if (
      typeof parsed?.createdAt === 'string' &&
      typeof parsed?.id === 'string' &&
      parsed.id.length > 0 &&
      !Number.isNaN(Date.parse(parsed.createdAt))
    ) {
      return {
        createdAt: parsed.createdAt,
        id: parsed.id,
        ...(typeof parsed.score === 'number' && Number.isFinite(parsed.score)
          ? { score: parsed.score }
          : {}),
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clampPageLimit(limit: number | undefined, defaultLimit = 20, maxLimit = 50): number {
  if (!limit || !Number.isFinite(limit) || limit < 1) return defaultLimit;
  return Math.min(Math.floor(limit), maxLimit);
}
