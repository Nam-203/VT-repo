import {
  CreateRoleDto,
  Permission,
  RedisService,
  Role,
  UpdateRoleDto,
} from '@libs/common';
import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';

@Injectable()
export class RoleService {
  constructor(
    @InjectRepository(Role)
    private roleRepository: Repository<Role>,
    @InjectRepository(Permission)
    private readonly permissionRepo: Repository<Permission>,
    @Optional() private readonly redisService?: RedisService
  ) { }
  async findAll(): Promise<Role[]> {
    const qb = this.roleRepository.createQueryBuilder('role');
    qb.leftJoinAndSelect('role.permissions', 'permissions');
    qb.leftJoin('role.users', 'users')
      .addSelect(['users.id']);
    return qb.getMany();
  }

  async createRole(dto: CreateRoleDto): Promise<Role> {
    const role = this.roleRepository.create(dto);
    return this.roleRepository.save(role);
  }

  async findOne(id: string): Promise<Role> {
    if (!id) throw new NotFoundException(`Role ${id} not found`);
    const role = await this.roleRepository.findOne({ where: { id } });
    if (!role) throw new NotFoundException(`Role ${id} not found`);
    return role;
  }

  async updateRole(
    id: string,
    dto: UpdateRoleDto & { permissionIds?: string[]; isAdmin?: boolean }
  ) {
    const { permissionIds, name, isAdmin } = dto;
    const role = await this.roleRepository.findOne({
      where: { id },
      relations: ['users'],
    });
    if (!role) throw new NotFoundException(`Role ${id} not found`);
    if (name) role.name = name;
    if (isAdmin !== undefined) role.isAdmin = isAdmin;
    if (permissionIds && permissionIds.length > 0) {
      const permissionsList = await this.permissionRepo.find({
        where: { id: In(permissionIds) },
      });
      role.permissions = permissionsList;
    }
    const saved = await this.roleRepository.save(role);
    const affectedUserIds = (role.users ?? []).map((u) => u.id);
    await this.redisService
      ?.invalidateUsersPermissionsCache(affectedUserIds)
      .catch(() => undefined);
    return saved;
  }

  async deleteRole(id: string): Promise<void> {
    const role = await this.roleRepository.findOne({
      where: { id },
      relations: ['users'],
    });
    const affectedUserIds = (role?.users ?? []).map((u) => u.id);
    await this.roleRepository.delete(id);
    await this.redisService
      ?.invalidateUsersPermissionsCache(affectedUserIds)
      .catch(() => undefined);
  }
}
