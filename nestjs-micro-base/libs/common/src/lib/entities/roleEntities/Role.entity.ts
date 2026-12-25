import {
  Entity,
  Column,
  PrimaryGeneratedColumn,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  ManyToMany,
  JoinTable,
} from 'typeorm';
import { Permission } from '../permissionEntities/perrmission.entity';
import { User } from '../userEntities/user.entity';
import { EUserRole } from '../../enum/role.enum';

@Entity()
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  @Column({
    type: 'enum',
    enum: EUserRole,
    default: EUserRole.Member,
  })
  name!: string;
  @Column()
  isAdmin!: boolean;
  @ManyToMany(() => Permission, (permission) => permission.roles, {
    onDelete: 'CASCADE',
  })
  @JoinTable({
    name: 'role_has_permissions',
    joinColumn: { name: 'role_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'permission_id', referencedColumnName: 'id' },
  })
  permissions!: Permission[];
  @CreateDateColumn()
  createdAt!: Date;
  @ManyToMany(() => User, (user) => user.roles)
  users!: User[];
  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date;
}
