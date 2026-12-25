import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { PostType, PostVisibility } from '@libs/contracts';

export interface PostMediaJson {
  id: string;
  url: string;
  type: 'IMAGE' | 'VIDEO';
  alt?: string;
}

@Entity({ schema: 'social', name: 'posts' })
@Index(['authorId', 'createdAt'])
@Index(['createdAt', 'id'])
@Index(['parentPostId', 'createdAt'])
@Index(['communityId', 'createdAt'])
export class Post {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'author_id', type: 'uuid' })
  authorId!: string;

  @Column({ type: 'varchar', length: 20, default: PostType.POST })
  type!: PostType;

  @Column({ type: 'text', default: '' })
  content!: string;

  @Column({ name: 'content_warning', type: 'varchar', length: 120, nullable: true })
  contentWarning?: string | null;

  @Column({ name: 'parent_post_id', type: 'uuid', nullable: true })
  parentPostId?: string | null;

  @Column({ name: 'root_post_id', type: 'uuid', nullable: true })
  rootPostId?: string | null;

  @Column({ name: 'quoted_post_id', type: 'uuid', nullable: true })
  quotedPostId?: string | null;

  @Column({ name: 'community_id', type: 'uuid', nullable: true })
  communityId?: string | null;

  @Column({ type: 'varchar', length: 20, default: PostVisibility.PUBLIC })
  visibility!: PostVisibility;

  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  media!: PostMediaJson[];

  @Column({ name: 'likes_count', type: 'integer', default: 0 })
  likesCount!: number;

  @Column({ name: 'replies_count', type: 'integer', default: 0 })
  repliesCount!: number;

  @Column({ name: 'reposts_count', type: 'integer', default: 0 })
  repostsCount!: number;

  @Column({ name: 'is_pinned', type: 'boolean', default: false })
  isPinned!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt?: Date | null;
}
