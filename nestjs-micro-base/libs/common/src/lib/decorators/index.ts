import { SetMetadata } from '@nestjs/common';
import { PermissionEnum } from '../enum/permission.enum';
import { Reflector } from '@nestjs/core';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const Permissions = Reflector.createDecorator<PermissionEnum[]>();
// export const Permissions = (...permissions: PermissionEnum[]) =>
//     SetMetadata('permissions', permissions);
// export const Role = (...roles: PermissionEnum[]) => SetMetadata('roles', roles);

export * from './ownership.decorator';
export * from './current-user.decorator';

