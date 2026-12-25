import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import {
  CreateBucketCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'node:crypto';
import { extname } from 'node:path';
import { In, Repository } from 'typeorm';
import { SettingsService } from '../settings/settings.service';
import type { PostMediaJson } from '../posts/post.entity';
import {
  MediaAsset,
  MediaAssetStatus,
  MediaPurpose,
} from './media-asset.entity';

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const ALLOWED_VIDEO_MIMES = new Set([
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);
const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};
const PRESIGNED_URL_TTL_SECONDS = 300;
const MB = 1024 * 1024;

export interface RequestUploadUrlInput {
  ownerId: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  purpose: MediaPurpose;
}

export interface RegisterLocalAssetInput {
  ownerId: string;
  objectKey: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  purpose: MediaPurpose;
  publicUrl: string;
}

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly bucket: string;
  private readonly publicEndpoint: string;
  private readonly verifyHead: boolean;
  private readonly s3Client: S3Client;
  private bucketEnsured = false;

  constructor(
    @InjectRepository(MediaAsset)
    private readonly mediaRepo: Repository<MediaAsset>,
    private readonly settingsService: SettingsService,
    private readonly configService: ConfigService
  ) {
    const endpoint =
      this.configService.get<string>('S3_ENDPOINT') ?? 'http://localhost:9000';
    const region = this.configService.get<string>('S3_REGION') ?? 'us-east-1';
    this.bucket =
      this.configService.get<string>('S3_BUCKET') ?? 'social-media';
    this.publicEndpoint = (
      this.configService.get<string>('S3_PUBLIC_ENDPOINT') ?? endpoint
    ).replace(/\/$/, '');
    this.verifyHead =
      this.configService.get<string>('MEDIA_VERIFY_S3_HEAD') === 'true';

    this.s3Client = new S3Client({
      region,
      endpoint,
      forcePathStyle:
        (this.configService.get<string>('S3_FORCE_PATH_STYLE') ?? 'true') ===
        'true',
      credentials: {
        accessKeyId:
          this.configService.get<string>('S3_ACCESS_KEY') ?? 'minioadmin',
        secretAccessKey:
          this.configService.get<string>('S3_SECRET_KEY') ?? 'minioadmin123',
      },
    });
  }

  private async ensureBucketExists(): Promise<void> {
    if (this.bucketEnsured) return;
    try {
      await this.s3Client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      this.bucketEnsured = true;
    } catch {
      try {
        await this.s3Client.send(
          new CreateBucketCommand({ Bucket: this.bucket })
        );
        this.bucketEnsured = true;
      } catch (err) {
        this.logger.warn(
          `Bucket ensure skipped (${this.bucket}): ${
            err instanceof Error ? err.message : 'unknown'
          }`
        );
      }
    }
  }

  async requestUploadUrl(input: RequestUploadUrlInput) {
    const mimeType = (input.mimeType ?? '').trim().toLowerCase();
    const isImage = ALLOWED_IMAGE_MIMES.has(mimeType);
    const isVideo = ALLOWED_VIDEO_MIMES.has(mimeType);

    if (!isImage && !isVideo) {
      throw new BadRequestException(
        `Unsupported media MIME type: ${mimeType || 'empty'}`
      );
    }

    const sizeBytes = Number(input.sizeBytes);
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      throw new BadRequestException('sizeBytes must be a positive number');
    }

    const publicConfig = await this.settingsService.getPublic();
    const maxMb = isImage
      ? publicConfig['media.image_max_size_mb']
      : publicConfig['reel.max_size_mb'];
    if (sizeBytes > maxMb * MB) {
      throw new BadRequestException(
        `File exceeds maximum allowed size of ${maxMb} MB`
      );
    }

    const validPurposes = Object.values(MediaPurpose);
    const purpose = validPurposes.includes(input.purpose)
      ? input.purpose
      : MediaPurpose.POST;

    const rawExt = extname(input.fileName ?? '').toLowerCase();
    const safeExt =
      /^\.[a-z0-9]{1,8}$/.test(rawExt) ? rawExt : MIME_TO_EXT[mimeType] ?? '';
    const safeName = (input.fileName ?? `file${safeExt}`).slice(0, 255);
    const objectKey = `${purpose.toLowerCase()}/${input.ownerId}/${randomUUID()}${safeExt}`;
    const publicUrl = `${this.publicEndpoint}/${this.bucket}/${objectKey}`;

    await this.ensureBucketExists();

    const asset = await this.mediaRepo.save(
      this.mediaRepo.create({
        ownerId: input.ownerId,
        objectKey,
        bucket: this.bucket,
        fileName: safeName,
        mimeType,
        sizeBytes: String(Math.round(sizeBytes)),
        purpose,
        status: MediaAssetStatus.PENDING,
        publicUrl,
      })
    );

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      ContentType: mimeType,
    });
    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: PRESIGNED_URL_TTL_SECONDS,
    });

    return {
      assetId: asset.id,
      uploadUrl,
      publicUrl,
      objectKey,
      expiresIn: PRESIGNED_URL_TTL_SECONDS,
    };
  }

  async confirmUpload(assetId: string, ownerId: string) {
    const asset = await this.mediaRepo.findOne({ where: { id: assetId } });
    if (!asset) {
      throw new NotFoundException('Media asset not found');
    }
    if (asset.ownerId !== ownerId) {
      throw new ForbiddenException('You do not own this media asset');
    }

    if (this.verifyHead) {
      try {
        await this.s3Client.send(
          new HeadObjectCommand({
            Bucket: asset.bucket,
            Key: asset.objectKey,
          })
        );
      } catch {
        asset.status = MediaAssetStatus.FAILED;
        await this.mediaRepo.save(asset);
        throw new BadRequestException(
          'Uploaded object not found in storage'
        );
      }
    }

    asset.status = MediaAssetStatus.READY;
    await this.mediaRepo.save(asset);

    return {
      id: asset.id,
      assetId: asset.id,
      status: asset.status,
      publicUrl: asset.publicUrl,
      mimeType: asset.mimeType,
      type: ALLOWED_VIDEO_MIMES.has(asset.mimeType) ? 'VIDEO' : 'IMAGE',
    };
  }

  async getAsset(assetId: string, requesterId: string) {
    const asset = await this.mediaRepo.findOne({ where: { id: assetId } });
    if (!asset) {
      throw new NotFoundException('Media asset not found');
    }
    if (
      asset.status !== MediaAssetStatus.READY &&
      asset.ownerId !== requesterId
    ) {
      throw new ForbiddenException('Media asset is not accessible');
    }
    return {
      id: asset.id,
      ownerId: asset.ownerId,
      status: asset.status,
      mimeType: asset.mimeType,
      sizeBytes: Number(asset.sizeBytes),
      purpose: asset.purpose,
      publicUrl: asset.publicUrl,
      createdAt: asset.createdAt.toISOString(),
    };
  }

  async registerLocalAsset(input: RegisterLocalAssetInput) {
    const mimeType = (input.mimeType ?? '').trim().toLowerCase();
    const isImage = ALLOWED_IMAGE_MIMES.has(mimeType);
    const isVideo = ALLOWED_VIDEO_MIMES.has(mimeType);
    if (!isImage && !isVideo) {
      throw new BadRequestException(
        `Unsupported media MIME type: ${mimeType || 'empty'}`
      );
    }

    const sizeBytes = Number(input.sizeBytes);
    if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) {
      throw new BadRequestException('sizeBytes must be a positive number');
    }

    const publicConfig = await this.settingsService.getPublic();
    const maxMb = isImage
      ? publicConfig['media.image_max_size_mb']
      : publicConfig['reel.max_size_mb'];
    if (sizeBytes > maxMb * MB) {
      throw new BadRequestException(
        `File exceeds maximum allowed size of ${maxMb} MB`
      );
    }

    const validPurposes = Object.values(MediaPurpose);
    const purpose = validPurposes.includes(input.purpose)
      ? input.purpose
      : MediaPurpose.POST;

    const asset = await this.mediaRepo.save(
      this.mediaRepo.create({
        ownerId: input.ownerId,
        objectKey: input.objectKey,
        bucket: 'local',
        fileName: (input.fileName ?? 'file').slice(0, 255),
        mimeType,
        sizeBytes: String(Math.round(sizeBytes)),
        purpose,
        status: MediaAssetStatus.READY,
        publicUrl: input.publicUrl,
      })
    );

    return {
      id: asset.id,
      assetId: asset.id,
      status: asset.status,
      publicUrl: asset.publicUrl,
      mimeType: asset.mimeType,
      type: isVideo ? 'VIDEO' : 'IMAGE',
    };
  }

  async resolveOwnedReadyMedia(
    ownerId: string,
    mediaIds: string[]
  ): Promise<PostMediaJson[]> {
    const uniqueIds = Array.from(new Set(mediaIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];
    const assets = await this.mediaRepo.find({
      where: {
        id: In(uniqueIds),
        ownerId,
        status: MediaAssetStatus.READY,
      },
    });
    if (assets.length === 0) return [];
    const map = new Map(assets.map((a) => [a.id, a]));
    return uniqueIds
      .map((id) => map.get(id))
      .filter((a): a is MediaAsset => Boolean(a && a.publicUrl))
      .map((a) => ({
        id: a.id,
        url: a.publicUrl as string,
        type: ALLOWED_VIDEO_MIMES.has(a.mimeType) ? 'VIDEO' : 'IMAGE',
      }));
  }
}
