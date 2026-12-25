import { ApiHideProperty } from '@nestjs/swagger';
import { Role } from '../roleEntities/Role.entity';
import { Column, Entity, ManyToMany, PrimaryGeneratedColumn } from 'typeorm';
import { PermissionEnum } from '../../enum/permission.enum';

@Entity()

export class Permission {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'enum',
    enum: PermissionEnum,
    default: PermissionEnum.READ,
  })
  name!: string;

  @ApiHideProperty()
  @ManyToMany(() => Role, (role) => role.permissions)
  roles!: Role[];
}