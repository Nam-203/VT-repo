import { FeedService } from './feed.service';

describe('FeedService', () => {
  const createQb = (rows: unknown[]) => ({
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    take: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(rows),
  });

  const postRepo = { createQueryBuilder: jest.fn() };
  const hashtagRepo = { findOne: jest.fn().mockResolvedValue(null) };
  const postHashtagRepo = { find: jest.fn().mockResolvedValue([]) };
  const graphService = {
    getFollowingIds: jest.fn().mockResolvedValue(['u-2']),
    getExcludedUserIds: jest
      .fn()
      .mockResolvedValue({ blockedIds: ['u-9'], mutedIds: [], allExcludedIds: ['u-9'] }),
  };
  const postsService = { hydratePosts: jest.fn(async (items) => items) };

  let service: FeedService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new FeedService(
      postRepo as never,
      hashtagRepo as never,
      postHashtagRepo as never,
      graphService as never,
      postsService as never
    );
  });

  it('returns nextCursor when more items exist than requested limit', async () => {
    const now = new Date('2026-12-22T00:00:00Z');
    const qb = createQb([
      { id: 'p-1', createdAt: now },
      { id: 'p-2', createdAt: now },
      { id: 'p-3', createdAt: now },
    ]);
    postRepo.createQueryBuilder.mockReturnValue(qb);

    const page = await service.getFollowingFeed('u-1', undefined, 2);
    expect(page.items).toHaveLength(2);
    expect(page.nextCursor).toBeTruthy();
  });

  it('filters out 2-way blocked users in For You feed', async () => {
    const qb = createQb([]);
    postRepo.createQueryBuilder.mockReturnValue(qb);

    await service.getForYouFeed('u-1', undefined, 10);
    expect(qb.andWhere).toHaveBeenCalledWith(
      'p.authorId NOT IN (:...excluded)',
      { excluded: ['u-9'] }
    );
  });
});
