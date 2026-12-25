import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

const ALLOWED_ADMIN_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'MODERATOR']);

function normalizeRoleName(name?: string | null): string {
  return String(name ?? '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_');
}

@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const user = req.user;
    if (!user) return false;

    const roles: Array<{ name?: string; isAdmin?: boolean }> = user.roles ?? [];
    const hasAdminFlag =
      Boolean(user.isAdmin) || roles.some((r) => Boolean(r?.isAdmin));
    const hasAdminRole =
      ALLOWED_ADMIN_ROLES.has(normalizeRoleName(user.role)) ||
      roles.some((r) => ALLOWED_ADMIN_ROLES.has(normalizeRoleName(r?.name)));

    if (!hasAdminFlag && !hasAdminRole) {
      throw new ForbiddenException('Admin access is required');
    }
    return true;
  }
}
