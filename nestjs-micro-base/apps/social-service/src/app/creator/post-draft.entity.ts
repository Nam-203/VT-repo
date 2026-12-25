import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ schema: 'social', name: 'post_drafts' })
export class PostDraft {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'author_id', type: 'uuid' })
  authorId!: string;

  @Column({ type: 'text', default: '' })
  content!: string;

  @Column({ name: 'content_warning', type: 'varchar', length: 120, nullable: true })
  contentWarning!: string | null;

  @Column({ name: 'media_ids', type: 'jsonb', default: () => "'[]'::jsonb" })
  mediaIds!: string[];

  @Column({ name: 'poll_options', type: 'jsonb', default: () => "'[]'::jsonb" })
  pollOptions!: string[];

  @Column({ name: 'scheduled_at', type: 'timestamptz', nullable: true })
  scheduledAt!: Date | null;

  @Column({ type: 'varchar', length: 20, default: 'DRAFT' })
  status!: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED';

  @Column({ name: 'published_post_id', type: 'uuid', nullable: true })
  publishedPostId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
