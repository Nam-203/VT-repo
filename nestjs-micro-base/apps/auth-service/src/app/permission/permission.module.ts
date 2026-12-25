import { Module } from '@nestjs/common';
import { PermissionController } from './common/permission.controller';
import { PermissionService } from './common/permission.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Permission } from '@libs/common';
@Module({
  imports: [TypeOrmModule.forFeature([Permission])],
  controllers: [PermissionController],
  exports: [PermissionService],
  providers: [PermissionService],
})
export class PermissionModule {}
