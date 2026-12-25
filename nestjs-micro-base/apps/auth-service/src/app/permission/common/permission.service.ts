import {  Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Permission } from '@libs/common';
import { Repository } from 'typeorm';

@Injectable()
export class PermissionService {
    constructor(@InjectRepository(Permission) private readonly permissionRepository: Repository<Permission>) {}
    async findAll(): Promise<Permission[]> {
        return this.permissionRepository.find();
    }
   async getPermissionById(id: string): Promise<Permission> {
        const permission = await this.permissionRepository.findOne({ where: { id }});
        if (!permission) {
            throw new NotFoundException('Permission not found');
        }   
        return permission;  
    }
}
