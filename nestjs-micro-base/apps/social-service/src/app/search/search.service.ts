import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { RedisService } from '@libs/common';
import { Post } from '../posts/post.entity';
import { PostsHydratorService } from '../posts/posts-hydrator.service';
import { SocialGraphService } from '../social-graph/social-graph.service';

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

export interface SearchInput {
  q: string;
  type?: 'all' | 'users' | 'posts' | 'hashtags' | 'communities';
  viewerId?: string | null;
  limit?: number;
}

@Injectable()
export class SearchService {
  constructor(
    private readonly dataSource: DataSource,
    @InjectRepository(Post)
    private readonly postRepo: Repository<Post>,
    private readonly graphService: SocialGraphService,
    private readonly hydrator: PostsHydratorService,
    @Optional() private readonly redisService?: RedisService
  ) {}

  async search(input: SearchInput) {
    const query = (input.q ?? '').trim();
    if (!query) {
      return { users: [], posts: [], hashtags: [], communities: [] };
    }

    const limit = Math.min(50, Math.max(1, Number(input.limit) || 20));
    const type = input.type ?? 'all';
    const { blockedIds, allExcludedIds } =
      await this.graphService.getExcludedUserIds(input.viewerId);

    const [users, posts, hashtags, communities] = await Promise.all([
      type === 'all' || type === 'users'
        ? this.searchUsers(query, blockedIds, input.viewerId, limit)
        : Promise.resolve([]),
      type === 'all' || type === 'posts'
        ? this.searchPosts(query, allExcludedIds, input.viewerId, limit)
        : Promise.resolve([]),
      type === 'all' || type === 'hashtags'
        ? this.searchHashtags(query, limit)
        : Promise.resolve([]),
      type === 'all' || type === 'communities'
        ? this.searchCommunities(query, limit)
        : Promise.resolve([]),
    ]);

    return { users, posts, hashtags, communities };
  }

  private async searchUsers(
    query: string,
    blockedIds: string[],
    viewerId: string | null | undefined,
    limit: number
  ) {
    const normalized = query.toLowerCase();
    const pattern = `%${escapeLike(normalized)}%`;
    const params: unknown[] = [pattern, normalized, limit];
    let excludeClause = '';
    if (blockedIds.length > 0) {
      params.push(blockedIds);
      excludeClause = `AND "user_id" <> ALL($4::uuid[])`;
    }

    const rows = await this.dataSource.query(
      `
      SELECT
        "user_id" AS "userId",
        "username",
        "display_name" AS "displayName",
        "avatar_url" AS "avatarUrl",
        "bio"
      FROM "social"."user_profiles"
      WHERE (
        lower("username") LIKE $1 ESCAPE '\\'
        OR "social"."f_unaccent"(lower("display_name")) LIKE "social"."f_unaccent"($1) ESCAPE '\\'
        OR "social"."f_unaccent"(lower(COALESCE("bio", ''))) LIKE "social"."f_unaccent"($1) ESCAPE '\\'
        OR similarity("social"."f_unaccent"(lower("display_name")), "social"."f_unaccent"($2)) > 0.25
      )
      ${excludeClause}
      ORDER BY similarity("social"."f_unaccent"(lower("display_name")), "social"."f_unaccent"($2)) DESC,
               "followers_count" DESC
      LIMIT $3
      `,
      params
    );

    const userIds = rows.map((r: Record<string, unknown>) => String(r.userId));
    const followingSet = new Set<string>();
    if (viewerId && userIds.length > 0) {
      const followRows = await this.dataSource.query(
        `SELECT "following_id" AS "followingId" FROM "social"."user_follows"
         WHERE "follower_id" = $1 AND "following_id" = ANY($2::uuid[])`,
        [viewerId, userIds]
      );
      for (const fr of followRows) {
        followingSet.add(String(fr.followingId));
      }
    }

    return rows.map((r: Record<string, unknown>) => {
      const uid = String(r.userId);
      return {
        userId: uid,
        username: String(r.username),
        displayName: String(r.displayName),
        avatarUrl: (r.avatarUrl as string | null) ?? null,
        bio: (r.bio as string | null) ?? null,
        isFollowing: followingSet.has(uid),
      };
    });
  }

  private async searchPosts(
    query: string,
    excludedAuthorIds: string[],
    viewerId: string | null | undefined,
    limit: number
  ) {
    const normalized = query.toLowerCase();
    const pattern = `%${escapeLike(normalized)}%`;
    const params: unknown[] = [pattern, normalized, limit];
    let excludeClause = '';
    if (excludedAuthorIds.length > 0) {
      params.push(excludedAuthorIds);
      excludeClause = `AND "author_id" <> ALL($4::uuid[])`;
    }

    const rows = await this.dataSource.query(
      `
      SELECT "id"
      FROM "social"."posts"
      WHERE "visibility" = 'PUBLIC'
        AND "deleted_at" IS NULL
        AND (
          "social"."f_unaccent"(lower("content")) LIKE "social"."f_unaccent"($1) ESCAPE '\\'
          OR similarity("social"."f_unaccent"(lower("content")), "social"."f_unaccent"($2)) > 0.2
        )
        ${excludeClause}
      ORDER BY similarity("social"."f_unaccent"(lower("content")), "social"."f_unaccent"($2)) DESC,
               "created_at" DESC
      LIMIT $3
      `,
      params
    );

    if (!rows.length) return [];
    const ids = rows.map((r: { id: string }) => r.id);
    const posts = await this.postRepo
      .createQueryBuilder('p')
      .where('p.id IN (:...ids)', { ids })
      .getMany();
    const byId = new Map(posts.map((p) => [p.id, p]));
    const ordered = ids
      .map((id: string) => byId.get(id))
      .filter((p: Post | undefined): p is Post => Boolean(p));
    return this.hydrator.hydratePosts(ordered, viewerId);
  }

  private async searchHashtags(query: string, limit: number) {
    const clean = query.replace(/^#/, '').toLowerCase();
    const rows = await this.dataSource.query(
      `
      SELECT h."tag", COUNT(ph."post_id")::int AS "postsCount"
      FROM "social"."hashtags" h
      INNER JOIN "social"."post_hashtags" ph ON ph."hashtag_id" = h."id"
      INNER JOIN "social"."posts" p ON p."id" = ph."post_id"
      WHERE lower(h."tag") LIKE $1 ESCAPE '\\'
        AND p."deleted_at" IS NULL
        AND p."visibility" = 'PUBLIC'
      GROUP BY h."id", h."tag"
      HAVING COUNT(ph."post_id") > 0
      ORDER BY COUNT(ph."post_id") DESC
      LIMIT $2
      `,
      [`%${escapeLike(clean)}%`, limit]
    );
    return rows.map((r: { tag: string; postsCount: number | string }) => ({
      tag: r.tag,
      postsCount: Number(r.postsCount),
    }));
  }

  private async searchCommunities(query: string, limit: number) {
    const normalized = query.toLowerCase();
    const pattern = `%${escapeLike(normalized)}%`;
    try {
      const rows = await this.dataSource.query(
        `
        SELECT "id", "slug", "name", "description", "members_count" AS "membersCount", "is_private" AS "isPrivate"
        FROM "social"."communities"
        WHERE "is_private" = false
          AND (
            "social"."f_unaccent"(lower("name")) LIKE "social"."f_unaccent"($1) ESCAPE '\\'
            OR lower("slug") LIKE $1 ESCAPE '\\'
            OR similarity("social"."f_unaccent"(lower("name")), "social"."f_unaccent"($2)) > 0.25
          )
        ORDER BY "members_count" DESC
        LIMIT $3
        `,
        [pattern, normalized, limit]
      );
      return rows.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        slug: String(r.slug),
        name: String(r.name),
        description: String(r.description ?? ''),
        membersCount: Number(r.membersCount ?? 0),
        isPrivate: Boolean(r.isPrivate),
      }));
    } catch {
      return [];
    }
  }

  async getTrending(input: {
    limit?: number;
    windowHours?: number;
    viewerId?: string | null;
  }) {
    const limit = Math.min(30, Math.max(1, Number(input.limit) || 10));
    const windowHours = Math.min(
      168,
      Math.max(1, Number(input.windowHours) || 48)
    );

    const cacheKey = `trending:hashtags:${windowHours}:${limit}`;
    let hashtags: Array<{ tag: string; postsCount: number | string; uniqueAuthors?: number }> = [];
    if (this.redisService) {
      const cached = await this.redisService.getString(cacheKey).catch(() => null);
      if (cached) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) hashtags = parsed;
        } catch {
          hashtags = [];
        }
      }
    }

    if (!hashtags.length) {
      hashtags = await this.dataSource.query(
        `
        SELECT h."tag",
               COUNT(ph."post_id")::int AS "postsCount",
               COUNT(DISTINCT p."author_id")::int AS "uniqueAuthors"
        FROM "social"."hashtags" h
        INNER JOIN "social"."post_hashtags" ph ON ph."hashtag_id" = h."id"
        INNER JOIN "social"."posts" p ON p."id" = ph."post_id"
        WHERE p."deleted_at" IS NULL
          AND p."visibility" = 'PUBLIC'
          AND p."created_at" >= now() - ($1::int * interval '1 hour')
        GROUP BY h."id", h."tag"
        ORDER BY COUNT(DISTINCT p."author_id") DESC, COUNT(ph."post_id") DESC, h."posts_count" DESC
        LIMIT $2
        `,
        [windowHours, limit]
      );

      if (!hashtags.length) {
        hashtags = await this.dataSource.query(
          `
          SELECT h."tag", COUNT(ph."post_id")::int AS "postsCount"
          FROM "social"."hashtags" h
          INNER JOIN "social"."post_hashtags" ph ON ph."hashtag_id" = h."id"
          INNER JOIN "social"."posts" p ON p."id" = ph."post_id"
          WHERE p."deleted_at" IS NULL
            AND p."visibility" = 'PUBLIC'
          GROUP BY h."id", h."tag"
          HAVING COUNT(ph."post_id") > 0
          ORDER BY COUNT(ph."post_id") DESC
          LIMIT $1
          `,
          [limit]
        );
      }

      if (this.redisService && hashtags.length > 0) {
        await this.redisService
          .setString(cacheKey, JSON.stringify(hashtags), 60)
          .catch(() => undefined);
      }
    }

    const { allExcludedIds } = await this.graphService.getExcludedUserIds(
      input.viewerId
    );
    const qb = this.postRepo
      .createQueryBuilder('p')
      .where('p.visibility = :vis', { vis: 'PUBLIC' })
      .andWhere('p.parentPostId IS NULL')
      .andWhere("p.createdAt >= now() - interval '72 hours'");

    if (allExcludedIds.length > 0) {
      qb.andWhere('p.authorId NOT IN (:...excluded)', {
        excluded: allExcludedIds,
      });
    }

    const hotPosts = await qb
      .orderBy(
        '(p.likesCount + p.repliesCount * 3 + p.repostsCount * 2.5)',
        'DESC'
      )
      .addOrderBy('p.createdAt', 'DESC')
      .take(limit)
      .getMany();

    const posts = await this.hydrator.hydratePosts(hotPosts, input.viewerId);

    return {
      hashtags: hashtags.map((h: { tag: string; postsCount: number | string }) => ({
        tag: h.tag,
        postsCount: Number(h.postsCount),
      })),
      posts,
    };
  }

  async getExplore(input: { viewerId?: string | null; limit?: number }) {
    const limit = Math.min(30, Math.max(1, Number(input.limit) || 15));
    const [trending, suggestedUsers] = await Promise.all([
      this.getTrending({ limit, viewerId: input.viewerId }),
      input.viewerId
        ? this.graphService.getSuggestions(input.viewerId, 6)
        : this.dataSource
            .query(
              `SELECT "user_id" AS "userId", "username", "display_name" AS "displayName",
                      "avatar_url" AS "avatarUrl", "bio"
               FROM "social"."user_profiles"
               WHERE "is_private" = false
               ORDER BY "followers_count" DESC, "posts_count" DESC
               LIMIT 6`
            )
            .then((rows: Array<Record<string, unknown>>) =>
              rows.map((r) => ({
                userId: String(r.userId),
                username: String(r.username),
                displayName: String(r.displayName),
                avatarUrl: (r.avatarUrl as string | null) ?? null,
                bio: (r.bio as string | null) ?? null,
                isFollowing: false,
              }))
            ),
    ]);

    return {
      trendingHashtags: trending.hashtags,
      posts: trending.posts,
      suggestedUsers,
    };
  }
}
