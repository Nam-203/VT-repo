import { ForbiddenException } from '@nestjs/common';
import { CustomFeedsService } from './custom-feeds.service';

describe('CustomFeedsService', () => {
  const feedRepo = {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
    create: jest.fn((d) => d),
    save: jest.fn(async (d) => ({ ...d, id: 'cf-1', createdAt: new Date() })),
    delete: jest.fn(),
  };
  const postRepo = { createQueryBuilder: jest.fn() };
  const postsService = { hydratePosts: jest.fn(async (p) => p) };
  const graphService = { getExcludedUserIds: jest.fn().mockResolvedValue({ allExcludedIds: [] }) };
  const dataSource = { query: jest.fn() };

  let service: CustomFeedsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CustomFeedsService(
      feedRepo as never,
      postRepo as never,
      postsService as never,
      graphService as never,
      dataSource as never
    );
  });

  it('blocks reading a private custom feed owned by someone else', async () => {
    feedRepo.findOne.mockResolvedValue({
      id: 'cf-1',
      ownerId: 'owner-1',
      isPublic: false,
    });
    await expect(service.getFeedPosts('cf-1', 'viewer-2')).rejects.toThrow(
      ForbiddenException
    );
  });

  it('normalizes hashtags on create', async () => {
    const created = await service.create({
      ownerId: 'u-1',
      name: 'Tech VN',
      hashtags: ['#NestJS', 'reactjs', '#nestjs'],
    });
    expect(created.hashtags).toEqual(['nestjs', 'reactjs']);
  });
});
