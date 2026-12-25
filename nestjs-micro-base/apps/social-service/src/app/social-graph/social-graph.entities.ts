import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
  UpdateDateColumn,
} from 'typeorm';
import { FollowRequestStatus } from '@libs/contracts';

@Entity({ schema: 'social', name: 'user_follows' })
@Unique(['followerId', 'followingId'])
@Index(['followingId'])
export class UserFollow {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'follower_id', type: 'uuid' })
  followerId!: string;

  @Column({ name: 'following_id', type: 'uuid' })
  followingId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity({ schema: 'social', name: 'follow_requests' })
@Unique(['requesterId', 'targetId'])
@Index(['targetId', 'status'])
export class FollowRequest {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'requester_id', type: 'uuid' })
  requesterId!: string;

  @Column({ name: 'target_id', type: 'uuid' })
  targetId!: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: FollowRequestStatus.PENDING,
  })
  status!: FollowRequestStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}

@Entity({ schema: 'social', name: 'user_blocks' })
@Unique(['blockerId', 'blockedId'])
@Index(['blockedId'])
export class UserBlock {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'blocker_id', type: 'uuid' })
  blockerId!: string;

  @Column({ name: 'blocked_id', type: 'uuid' })
  blockedId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity({ schema: 'social', name: 'user_mutes' })
@Unique(['muterId', 'mutedId'])
export class UserMute {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'muter_id', type: 'uuid' })
  muterId!: string;

  @Column({ name: 'muted_id', type: 'uuid' })
  mutedId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
