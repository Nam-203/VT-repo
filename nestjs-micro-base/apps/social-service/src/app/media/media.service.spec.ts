import {
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Repository } from 'typeorm';
import { SettingsService } from '../settings/settings.service';
import {
  MediaAsset,
  MediaAssetStatus,
  MediaPurpose,
} from './media-asset.entity';
import { MediaService } from './media.service';

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn().mockResolvedValue('https://minio.local/presigned-put'),
}));

describe('MediaService', () => {
  const mockSettings = {
    getPublic: jest.fn().mockResolvedValue({
      'media.image_max_size_mb': 10,
      'reel.max_size_mb': 150,
    }),
  } as unknown as SettingsService;

  const mockConfig = {
    get: jest.fn((key: string) => {
      if (key === 'S3_ENDPOINT') return 'http://localhost:9000';
      if (key === 'S3_BUCKET') return 'social-media';
      if (key === 'MEDIA_VERIFY_S3_HEAD') return 'false';
      return undefined;
    }),
  } as unknown as ConfigService;

  const createService = (repoOverrides: Partial<Repository<MediaAsset>> = {}) => {
    const repo = {
      create: jest.fn((v) => ({ id: 'asset-1', ...v })),
      save: jest.fn(async (v) => ({ id: 'asset-1', ...v })),
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
      ...repoOverrides,
    } as unknown as Repository<MediaAsset>;
    const service = new MediaService(repo, mockSettings, mockConfig);
    jest
      .spyOn(
        service as unknown as { ensureBucketExists: () => Promise<void> },
        'ensureBucketExists'
      )
      .mockResolvedValue();
    return { service, repo };
  };

  it('rejects unsupported MIME types', async () => {
    const { service } = createService();
    await expect(
      service.requestUploadUrl({
        ownerId: 'u1',
        fileName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        sizeBytes: 1024,
        purpose: MediaPurpose.POST,
      })
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects images exceeding SettingsService limit', async () => {
    const { service } = createService();
    await expect(
      service.requestUploadUrl({
        ownerId: 'u1',
        fileName: 'huge.png',
        mimeType: 'image/png',
        sizeBytes: 11 * 1024 * 1024,
        purpose: MediaPurpose.POST,
      })
    ).rejects.toThrow(BadRequestException);
  });

  it('issues presigned PUT URL for valid image upload', async () => {
    const { service, repo } = createService();
    const res = await service.requestUploadUrl({
      ownerId: 'u1',
      fileName: 'photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 2 * 1024 * 1024,
      purpose: MediaPurpose.POST,
    });
    expect(repo.save).toHaveBeenCalled();
    expect(res.assetId).toBe('asset-1');
    expect(res.uploadUrl).toBe('https://minio.local/presigned-put');
    expect(res.publicUrl).toContain('http://localhost:9000/social-media/post/u1/');
  });

  it('enforces ownership when confirming upload', async () => {
    const { service } = createService({
      findOne: jest.fn().mockResolvedValue({
        id: 'asset-1',
        ownerId: 'owner-A',
        status: MediaAssetStatus.PENDING,
        mimeType: 'image/png',
        bucket: 'social-media',
        objectKey: 'post/owner-A/x.png',
      }),
    });
    await expect(service.confirmUpload('asset-1', 'attacker-B')).rejects.toThrow(
      ForbiddenException
    );
  });

  it('resolves only owned READY media assets', async () => {
    const { service } = createService({
      find: jest.fn().mockResolvedValue([
        {
          id: 'm1',
          ownerId: 'u1',
          status: MediaAssetStatus.READY,
          mimeType: 'image/webp',
          publicUrl: 'http://localhost:9000/social-media/post/u1/m1.webp',
        },
        {
          id: 'm2',
          ownerId: 'u1',
          status: MediaAssetStatus.READY,
          mimeType: 'video/mp4',
          publicUrl: 'http://localhost:9000/social-media/reel/u1/m2.mp4',
        },
      ]),
    });
    const resolved = await service.resolveOwnedReadyMedia('u1', ['m1', 'm2']);
    expect(resolved).toEqual([
      {
        id: 'm1',
        url: 'http://localhost:9000/social-media/post/u1/m1.webp',
        type: 'IMAGE',
      },
      {
        id: 'm2',
        url: 'http://localhost:9000/social-media/reel/u1/m2.mp4',
        type: 'VIDEO',
      },
    ]);
  });

  it('registers a valid local uploaded asset as READY', async () => {
    const { service, repo } = createService();
    const res = await service.registerLocalAsset({
      ownerId: 'u1',
      objectKey: 'post/u1/test.png',
      fileName: 'test.png',
      mimeType: 'image/png',
      sizeBytes: 2048,
      purpose: MediaPurpose.POST,
      publicUrl: '/api/v1/media/files/post/u1/test.png',
    });
    expect(repo.save).toHaveBeenCalled();
    expect(res.status).toBe(MediaAssetStatus.READY);
    expect(res.type).toBe('IMAGE');
    expect(res.publicUrl).toBe('/api/v1/media/files/post/u1/test.png');
  });
});
