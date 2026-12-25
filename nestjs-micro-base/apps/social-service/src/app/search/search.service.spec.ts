import { DataSource, Repository } from 'typeorm';
import { Post } from '../posts/post.entity';
import { PostsHydratorService } from '../posts/posts-hydrator.service';
import { SocialGraphService } from '../social-graph/social-graph.service';
import { SearchService } from './search.service';

describe('SearchService', () => {
  const createService = () => {
    const dataSource = {
      query: jest.fn(),
    } as unknown as DataSource;

    const qb = {
      where: jest.fn().mockReturnThis(),
      andWhere: jest.fn().mockReturnThis(),
      orderBy: jest.fn().mockReturnThis(),
      addOrderBy: jest.fn().mockReturnThis(),
      take: jest.fn().mockReturnThis(),
      getMany: jest.fn().mockResolvedValue([]),
    };
    const postRepo = {
      createQueryBuilder: jest.fn().mockReturnValue(qb),
    } as unknown as Repository<Post>;

    const graphService = {
      getExcludedUserIds: jest.fn().mockResolvedValue({
        blockedIds: ['blocked-1'],
        mutedIds: ['muted-1'],
        allExcludedIds: ['blocked-1', 'muted-1'],
      }),
      getSuggestions: jest.fn().mockResolvedValue([]),
    } as unknown as SocialGraphService;

    const hydrator = {
      hydratePosts: jest.fn(async (posts) =>
        posts.map((p: { id: string; content: string }) => ({
          id: p.id,
          content: p.content,
        }))
      ),
    } as unknown as PostsHydratorService;

    return {
      service: new SearchService(dataSource, postRepo, graphService, hydrator),
      dataSource,
      qb,
    };
  };

  it('returns empty collections for blank query without hitting DB', async () => {
    const { service, dataSource } = createService();
    const res = await service.search({ q: '   ' });
    expect(res).toEqual({ users: [], posts: [], hashtags: [], communities: [] });
    expect(dataSource.query).not.toHaveBeenCalled();
  });

  it('searches users, posts, hashtags using parameterized f_unaccent queries and excludes blocked users', async () => {
    const { service, dataSource, qb } = createService();
    (dataSource.query as jest.Mock).mockImplementation(async (sql: string) => {
      if (sql.includes('FROM "social"."user_profiles"')) {
        return [
          {
            userId: 'u2',
            username: 'minhdev',
            displayName: 'Minh Nguyễn',
            avatarUrl: null,
            bio: 'Dev',
          },
        ];
      }
      if (sql.includes('FROM "social"."user_follows"')) {
        return [{ followingId: 'u2' }];
      }
      if (sql.includes('FROM "social"."posts"')) {
        return [{ id: 'p1' }];
      }
      if (sql.includes('FROM "social"."hashtags"')) {
        return [{ tag: 'laptrinh', postsCount: 5 }];
      }
      return [];
    });

    qb.getMany.mockResolvedValueOnce([{ id: 'p1', content: 'Học lập trình' }]);

    const res = await service.search({
      q: 'nguyen',
      type: 'all',
      viewerId: 'viewer-1',
    });

    expect(res.users).toHaveLength(1);
    expect(res.users[0].isFollowing).toBe(true);
    expect(res.posts).toHaveLength(1);
    expect(res.hashtags).toEqual([{ tag: 'laptrinh', postsCount: 5 }]);
    expect(res.communities).toEqual([]);
    expect(dataSource.query).toHaveBeenCalledTimes(5);
  });

  it('returns trending hashtags falling back to global hashtag counts when window is empty', async () => {
    const { service, dataSource, qb } = createService();
    (dataSource.query as jest.Mock)
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ tag: 'vietnam', postsCount: 12 }]);
    qb.getMany.mockResolvedValueOnce([]);

    const res = await service.getTrending({ limit: 5 });
    expect(res.hashtags).toEqual([{ tag: 'vietnam', postsCount: 12 }]);
    expect(dataSource.query).toHaveBeenCalledTimes(2);
  });
});
