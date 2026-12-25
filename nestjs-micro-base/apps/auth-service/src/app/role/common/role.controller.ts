import { BadRequestException, Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { RoleService } from './role.service';
import {
  CreateRoleDto,
  MESSAGEPATTERN,
  UpdateRole,
} from '@libs/common';

@Controller()
export class RoleController {
  constructor(private readonly roleService: RoleService) { }

  @MessagePattern(MESSAGEPATTERN.ROLE.GET_ALL_ROLES)
  findAllRoles() {
    return this.roleService.findAll();
  }
  @MessagePattern(MESSAGEPATTERN.ROLE.CREATE_ROLE)
  createRole(@Payload() createRoleDto: CreateRoleDto) {
    const { name } = createRoleDto;
    if (!name) {
      throw new BadRequestException('Role name  is required');
    }
    return this.roleService.createRole(createRoleDto);
  }

  @MessagePattern(MESSAGEPATTERN.ROLE.GET_ROLE_BY_ID)
  findOneRole(@Payload() id: string) {
    if (!id) {
      throw new BadRequestException('Id not found');
    }
    return this.roleService.findOne(id);
  }
  @MessagePattern(MESSAGEPATTERN.ROLE.UPDATE_ROLE)
  update(@Payload() payload: { id: string; updateRoleDto: UpdateRole }) {
    const { id, updateRoleDto } = payload;
    if (!id || !updateRoleDto) {
      throw new BadRequestException('Id or updateRoleDto not found');
    }
    const role = this.roleService.updateRole(id, updateRoleDto);
    console.log(role);
    return role;
  }
  @MessagePattern(MESSAGEPATTERN.ROLE.DELETE_ROLE)
  deleteRole(@Payload() id: string) {
    if (!id) {
      throw new BadRequestException('Id not found');
    }
    return this.roleService.deleteRole(id);
  }
}
