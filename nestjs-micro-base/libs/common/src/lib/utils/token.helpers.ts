import * as crypto from 'node:crypto';
import { User } from '../entities/userEntities/user.entity';

export const JWT_ALGORITHM = 'HS256' as const;
export const DEFAULT_JWT_ISSUER = 'auth-service';
export const DEFAULT_JWT_AUDIENCE = 'api-gateway';
export const BCRYPT_SALT_ROUNDS = 10;

const TIME_UNIT_MS: Record<string, number> = {
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
};

export interface JwtUserPayload {
  id?: string;
  sub?: string;
  email?: string;
  name?: string;
  status?: boolean;
  type?: 'access' | 'refresh';
  jti?: string;
  familyId?: string;
  roles?: Array<{
    id: string;
    name: string;
    isAdmin: boolean;
    permissions: Array<{
      id: string;
      name: string;
    }>;
  }>;
}

/**
 * Computes a deterministic SHA-256 hex digest for indexed DB storage/lookup.
 */
export function hashRawToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

/**
 * Converts a duration string (e.g. `15m`, `7d`) into milliseconds.
 */
export function parseExpireTimeMs(timeStr: string): number {
  const match = /^(\d+)([smhd])$/.exec(timeStr);
  if (!match) return 0;
  return parseInt(match[1], 10) * (TIME_UNIT_MS[match[2]] ?? 0);
}

/**
 * Builds the minimal access-token claims payload from a User entity.
 */
export function buildUserTokenPayload(user: User): JwtUserPayload {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    status: user.status,
    roles:
      user.roles?.map((role) => ({
        id: role.id,
        name: role.name,
        isAdmin: role.isAdmin,
        permissions:
          role.permissions?.map((permission) => ({
            id: permission.id,
            name: permission.name,
          })) || [],
      })) || [],
  };
}
