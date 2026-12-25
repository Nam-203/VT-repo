export * from './BaseEntities/base.entity';
export * from './userEntities/user.entity';
export * from './roleEntities/Role.entity';
export * from './permissionEntities/perrmission.entity';
export * from './refreshTokenEntities/refresh_token.entity';

import { User } from './userEntities/user.entity';
import { Role } from './roleEntities/Role.entity';
import { Permission } from './permissionEntities/perrmission.entity';
import { RefreshToken } from './refreshTokenEntities/refresh_token.entity';

/**
 * Core Auth & RBAC entities shared across services.
 * Add new domain entities here or create dedicated DataSources per service.
 */
export const ALL_ENTITIES = [
  User,
  Role,
  Permission,
  RefreshToken,
] as const;
