import { Module } from '@nestjs/common';
import { RoleService } from './common/role.service';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Permission, Role } from '@libs/common';
import { RoleController } from './common/role.controller';
@Module({
  imports: [TypeOrmModule.forFeature([Role, Permission])],
  controllers: [RoleController],
  providers: [RoleService],
  exports: [RoleService],
})
export class RoleModule {}
