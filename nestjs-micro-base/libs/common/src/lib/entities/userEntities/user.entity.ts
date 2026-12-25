import { ApiHideProperty, ApiProperty } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import {
  Column,
  DeleteDateColumn,
  Entity,
  JoinTable,
  ManyToMany,
  OneToMany,
  PrimaryGeneratedColumn,
  Unique,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';

import { Role } from '../roleEntities/Role.entity';
import { RefreshToken } from '../refreshTokenEntities/refresh_token.entity';
import { ETwoFactorType } from '../../enum/two-factor-type.enum';
import { AccountStatus } from '../../enum/account-status.enum';
@Entity()
@Unique(['email'])
@Index(['name', 'email', 'phone'])
export class User {
  @ApiProperty({
    description: 'Unique identifier of user',
    example: '550e8400-e29b-41d4-a716-446655440000',
  })
  @PrimaryGeneratedColumn('uuid')
  id!: string;
  @ApiProperty({ description: 'Email of user', example: 'example@gmail.com' })
  @Column({ unique: true, nullable: false })
  email!: string;
  @ApiHideProperty()
  @Column({ nullable: false })
  @Exclude({ toPlainOnly: true })
  password!: string;

  @ApiProperty({ description: 'Full name of user', example: 'John' })
  @Column({ nullable: false })
  name!: string;

  @ApiProperty({ description: 'Phone of user', example: '0123456789', required: false })
  @Column({ nullable: true, default: '' })
  phone!: string;

  @ApiProperty({ description: 'Address of user', example: '123 Hoang Dieu', required: false })
  @Column({ nullable: true, default: '' })
  address!: string;

  @ApiProperty({
    description: 'Avatar of user',
    example: 'https://example.com/avatar.jpg',
  })
  @Column({
    nullable: true,
  })
  avatar!: string;

  @ApiProperty({ description: 'Status of user', example: 1 })
  @Column({ default: false })
  status!: boolean;

  @ApiProperty({
    description: 'Lifecycle account status',
    enum: AccountStatus,
    default: AccountStatus.PENDING_VERIFY,
  })
  @Column({
    name: 'account_status',
    type: 'varchar',
    length: 32,
    default: AccountStatus.PENDING_VERIFY,
  })
  accountStatus!: AccountStatus;

  @Column({ name: 'suspended_until', type: 'timestamptz', nullable: true })
  suspendedUntil?: Date | null;

  @Column({ name: 'status_reason', type: 'text', nullable: true })
  statusReason?: string | null;

  @ApiHideProperty()
  @Column({ nullable: true })
  @Exclude({ toPlainOnly: true })
  twoFactorSecret!: string;

  @ApiHideProperty()
  @Exclude({ toPlainOnly: true })
  @Column({
    name: 'two_factor_recovery_codes',
    type: 'jsonb',
    default: () => "'[]'::jsonb",
  })
  twoFactorRecoveryCodes!: string[];

  @ApiProperty({ description: 'Whether 2FA is enabled', example: false })
  @Column({ default: false })
  isTwoFactorEnabled!: boolean;

  @ApiProperty({
    description: 'Type of 2FA method chosen by user',
    enum: ETwoFactorType,
    nullable: true,
  })
  @Column({ type: 'enum', enum: ETwoFactorType, nullable: true })
  twoFactorType!: ETwoFactorType;

  @ManyToMany(() => Role, (role) => role.users, { cascade: true })
  @JoinTable({
    name: 'user_roles',
    joinColumn: { name: 'user_id', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'role_id', referencedColumnName: 'id' },
  })
  roles!: Role[];

  @ApiHideProperty()
  @OneToMany(() => RefreshToken, (refreshToken) => refreshToken.user)
  refreshTokens!: RefreshToken[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn({ nullable: true })
  deletedAt?: Date;
}
