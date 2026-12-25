import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { OWNERSHIP_KEY, OwnershipOptions } from '../decorators/ownership.decorator';
import { EUserRole } from '../enum/role.enum';

@Injectable()
export class OwnershipGuard implements CanActivate {
  constructor(private reflector: Reflector) { }

  canActivate(context: ExecutionContext): boolean {
    const options = this.reflector.getAllAndOverride<OwnershipOptions>(
      OWNERSHIP_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!options) return true;

    const { source = 'params', key } = options;

    const request = context.switchToHttp().getRequest();

    const user = request.user;

    const data = request[source];

    const value = data?.[key];

    if (!user || !value) {
      throw new ForbiddenException('Missing user or resource');
    }

    const role =
      user.role ||
      (user.roles && user.roles.length > 0 ? user.roles[0].name : null);

    if (role === EUserRole.Admin || role === EUserRole.SuperAdmin) {
      return true;
    }

    const userIdentifier =
      key === 'email' ? user.email : (user.userId || user.id || user.sub);

    if (Array.isArray(value)) {
      const ok = value.every((id) => String(id).toLowerCase() === String(userIdentifier).toLowerCase());
      if (ok) return true;
    }

    if (String(userIdentifier).toLowerCase() === String(value).toLowerCase()) {
      return true;
    }

    throw new ForbiddenException(
      `Ownership failed: identifier=${userIdentifier}, resource=${JSON.stringify(value)}`,
    );
  }
}
