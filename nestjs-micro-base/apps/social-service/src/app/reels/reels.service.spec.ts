import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ReelsService } from './reels.service';

describe('ReelsService', () => {
  const reelRepo = {
    create: jest.fn((d) => d),
    save: jest.fn(async (d) => ({ ...d, id: 'r-1', createdAt: new Date() })),
    findOne: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
    softDelete: jest.fn(),
  };
  const dummyRepo = {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
    create: jest.fn((d) => d),
    save: jest.fn(),
  };
  const dataSource = { transaction: jest.fn(), query: jest.fn() };
  const mediaService = { getAsset: jest.fn() };
  const graphService = { getExcludedUserIds: jest.fn().mockResolvedValue({ allExcludedIds: [] }) };

  let service: ReelsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ReelsService(
      reelRepo as never,
      dummyRepo as never,
      dummyRepo as never,
      dummyRepo as never,
      dummyRepo as never,
      dataSource as never,
      mediaService as never,
      graphService as never
    );
  });

  it('rejects non-video media asset for Reels', async () => {
    mediaService.getAsset.mockResolvedValue({
      ownerId: 'u-1',
      status: 'READY',
      mimeType: 'image/png',
      publicUrl: '/api/v1/media/files/post/u-1/a.png',
    });
    await expect(
      service.createReel({ authorId: 'u-1', mediaAssetId: 'm-1' })
    ).rejects.toThrow(BadRequestException);
  });

  it('forbids creating a reel with another user asset', async () => {
    mediaService.getAsset.mockResolvedValue({
      ownerId: 'owner-2',
      status: 'READY',
      mimeType: 'video/mp4',
      publicUrl: '/api/v1/media/files/reel/owner-2/v.mp4',
    });
    await expect(
      service.createReel({ authorId: 'u-1', mediaAssetId: 'm-1' })
    ).rejects.toThrow(ForbiddenException);
  });

  it('creates reel from owned READY video asset', async () => {
    mediaService.getAsset.mockResolvedValue({
      ownerId: 'u-1',
      status: 'READY',
      mimeType: 'video/mp4',
      publicUrl: '/api/v1/media/files/reel/u-1/v.mp4',
    });
    const res = await service.createReel({
      authorId: 'u-1',
      mediaAssetId: 'm-1',
      caption: 'Hello Reels',
    });
    expect(res.videoUrl).toBe('/api/v1/media/files/reel/u-1/v.mp4');
    expect(res.caption).toBe('Hello Reels');
  });
});
