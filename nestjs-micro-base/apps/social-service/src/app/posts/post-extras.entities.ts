import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';

@Entity({ schema: 'social', name: 'post_likes' })
@Unique(['postId', 'userId'])
export class PostLike {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'post_id', type: 'uuid' })
  postId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity({ schema: 'social', name: 'post_reposts' })
@Unique(['postId', 'userId'])
export class PostRepost {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'post_id', type: 'uuid' })
  postId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity({ schema: 'social', name: 'post_bookmarks' })
@Unique(['postId', 'userId'])
@Index(['userId', 'createdAt'])
export class PostBookmark {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'post_id', type: 'uuid' })
  postId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity({ schema: 'social', name: 'post_polls' })
export class PostPoll {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'post_id', type: 'uuid', unique: true })
  postId!: string;

  @Column({ name: 'total_votes', type: 'integer', default: 0 })
  totalVotes!: number;

  @Column({ name: 'expires_at', type: 'timestamptz', nullable: true })
  expiresAt?: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity({ schema: 'social', name: 'poll_options' })
export class PollOption {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'poll_id', type: 'uuid' })
  pollId!: string;

  @Column({ type: 'varchar', length: 120 })
  text!: string;

  @Column({ name: 'votes_count', type: 'integer', default: 0 })
  votesCount!: number;

  @Column({ type: 'integer', default: 0 })
  position!: number;
}

@Entity({ schema: 'social', name: 'poll_votes' })
@Unique(['pollId', 'userId'])
export class PollVote {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'poll_id', type: 'uuid' })
  pollId!: string;

  @Column({ name: 'option_id', type: 'uuid' })
  optionId!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity({ schema: 'social', name: 'hashtags' })
export class Hashtag {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 80, unique: true })
  tag!: string;

  @Column({ name: 'posts_count', type: 'integer', default: 0 })
  postsCount!: number;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}

@Entity({ schema: 'social', name: 'post_hashtags' })
@Unique(['postId', 'hashtagId'])
export class PostHashtag {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'post_id', type: 'uuid' })
  postId!: string;

  @Column({ name: 'hashtag_id', type: 'uuid' })
  hashtagId!: string;
}
