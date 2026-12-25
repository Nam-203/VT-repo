import {
  ClientService,
  EUserRole,
  MESSAGEPATTERN,
  PermissionEnum,
  RedisService,
} from '@libs/common';
import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { firstValueFrom, timeout } from 'rxjs';

interface UserPermission {
  id: string;
  name: string;
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private readonly clientService: ClientService,
    private readonly reflector: Reflector,
    @Optional() private readonly redisService?: RedisService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>('isPublic', [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      return false;
    }
    const userRole = (user.role ?? '').toLowerCase();
    const isAdmin =
      user.isAdmin ||
      userRole === EUserRole.Admin.toLowerCase() ||
      userRole === EUserRole.SuperAdmin.toLowerCase();
    if (isAdmin) return true;
    const requiredPermissions = this.reflector.getAllAndOverride<
      PermissionEnum[]
    >('permissions', [context.getHandler(), context.getClass()]);
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true;
    }
    const cacheKey = `rbac:perms:${user.id}`;
    let userPermissions: UserPermission[] | null = null;
    if (this.redisService) {
      const cached = await this.redisService.getString(cacheKey).catch(() => null);
      if (cached) {
        try {
          userPermissions = JSON.parse(cached) as UserPermission[];
        } catch {
          userPermissions = null;
        }
      }
    }
    if (!userPermissions) {
      userPermissions = await firstValueFrom<UserPermission[]>(
        this.clientService.authClient
          .send(MESSAGEPATTERN.PERMISSION.GET_PERMISSION_BY_ID, user.id)
          .pipe(timeout(5000))
      );
      if (this.redisService && Array.isArray(userPermissions)) {
        await this.redisService
          .setString(cacheKey, JSON.stringify(userPermissions), 120)
          .catch(() => undefined);
      }
    }
    const granted = new Set(userPermissions.map((p) => p.name));
    const hasAllPermissions = requiredPermissions.every((required) =>
      granted.has(required)
    );
    if (!hasAllPermissions) {
      throw new ForbiddenException(
        'You do not have the required permissions to access this resource'
      );
    }
    return true;
  }
}
