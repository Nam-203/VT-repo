import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum MediaAssetStatus {
  PENDING = 'PENDING',
  READY = 'READY',
  FAILED = 'FAILED',
}

export enum MediaPurpose {
  POST = 'POST',
  AVATAR = 'AVATAR',
  COVER = 'COVER',
  REEL = 'REEL',
  MESSAGE = 'MESSAGE',
}

@Entity({ schema: 'social', name: 'media_assets' })
@Index('idx_media_assets_owner_created', ['ownerId', 'createdAt'])
export class MediaAsset {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId!: string;

  @Column({ name: 'object_key', type: 'varchar', length: 512, unique: true })
  objectKey!: string;

  @Column({ type: 'varchar', length: 128 })
  bucket!: string;

  @Column({ name: 'file_name', type: 'varchar', length: 255 })
  fileName!: string;

  @Column({ name: 'mime_type', type: 'varchar', length: 128 })
  mimeType!: string;

  @Column({ name: 'size_bytes', type: 'bigint' })
  sizeBytes!: string;

  @Column({ type: 'varchar', length: 32 })
  purpose!: MediaPurpose;

  @Column({
    type: 'varchar',
    length: 24,
    default: MediaAssetStatus.PENDING,
  })
  status!: MediaAssetStatus;

  @Column({ name: 'public_url', type: 'text', nullable: true })
  publicUrl!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
