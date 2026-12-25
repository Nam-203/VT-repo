import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  clampPageLimit,
  decodeCursor,
  encodeCursor,
  PostVisibility,
} from '@libs/contracts';
import { SocialGraphService } from '../social-graph/social-graph.service';
import { Post } from '../posts/post.entity';
import { Hashtag, PostHashtag } from '../posts/post-extras.entities';
import { PostsService } from '../posts/posts.service';

@Injectable()
export class FeedService {
  constructor(
    @InjectRepository(Post) private readonly postRepo: Repository<Post>,
    @InjectRepository(Hashtag) private readonly hashtagRepo: Repository<Hashtag>,
    @InjectRepository(PostHashtag)
    private readonly postHashtagRepo: Repository<PostHashtag>,
    private readonly graphService: SocialGraphService,
    private readonly postsService: PostsService
  ) {}

  async getFollowingFeed(
    viewerId: string,
    cursor?: string,
    rawLimit?: number
  ) {
    const limit = clampPageLimit(rawLimit, 20, 50);
    const [followingIds, { allExcludedIds }] = await Promise.all([
      this.graphService.getFollowingIds(viewerId),
      this.graphService.getExcludedUserIds(viewerId),
    ]);
    const excludedSet = new Set(allExcludedIds);
    const authorIds = Array.from(
      new Set([viewerId, ...followingIds.filter((id) => !excludedSet.has(id))])
    );
    if (authorIds.length === 0) {
      return { items: [], nextCursor: null };
    }

    const qb = this.postRepo
      .createQueryBuilder('p')
      .where('p.authorId IN (:...authorIds)', { authorIds })
      .andWhere('p.parentPostId IS NULL')
      .orderBy('p.createdAt', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .take(limit + 1);

    const decoded = decodeCursor(cursor);
    if (decoded) {
      qb.andWhere(
        '(p.createdAt < :cTime OR (p.createdAt = :cTime AND p.id < :cId))',
        { cTime: new Date(decoded.createdAt), cId: decoded.id }
      );
    }

    const rows = await qb.getMany();
    return this.buildPage(rows, limit, viewerId);
  }

  async getForYouFeed(
    viewerId?: string | null,
    cursor?: string,
    rawLimit?: number
  ) {
    const limit = clampPageLimit(rawLimit, 20, 50);
    const { allExcludedIds } = await this.graphService.getExcludedUserIds(viewerId);

    const qb = this.postRepo
      .createQueryBuilder('p')
      .where('p.visibility = :vis', { vis: PostVisibility.PUBLIC })
      .andWhere('p.parentPostId IS NULL');

    if (allExcludedIds.length > 0) {
      qb.andWhere('p.authorId NOT IN (:...excluded)', {
        excluded: allExcludedIds,
      });
    }

    const scoreExpr = '(p.likesCount * 2 + p.repliesCount * 3 + p.repostsCount * 4)';
    const decoded = decodeCursor(cursor);
    if (decoded) {
      if (typeof decoded.score === 'number') {
        qb.andWhere(
          `(${scoreExpr} < :cScore OR (${scoreExpr} = :cScore AND (p.createdAt < :cTime OR (p.createdAt = :cTime AND p.id < :cId))))`,
          {
            cScore: decoded.score,
            cTime: new Date(decoded.createdAt),
            cId: decoded.id,
          }
        );
      } else {
        qb.andWhere(
          '(p.createdAt < :cTime OR (p.createdAt = :cTime AND p.id < :cId))',
          { cTime: new Date(decoded.createdAt), cId: decoded.id }
        );
      }
    }

    // Weighted MVP ranking: recency + engagement with deterministic keyset cursor
    qb.orderBy(scoreExpr, 'DESC')
      .addOrderBy('p.createdAt', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .take(limit + 1);

    const rows = await qb.getMany();
    return this.buildPage(rows, limit, viewerId, true);
  }

  async getHashtagFeed(
    rawTag: string,
    viewerId?: string | null,
    cursor?: string,
    rawLimit?: number
  ) {
    const limit = clampPageLimit(rawLimit, 20, 50);
    const tag = rawTag.replace(/^#/, '').trim().toLowerCase();
    const hashtag = await this.hashtagRepo.findOne({ where: { tag } });
    if (!hashtag) return { items: [], nextCursor: null };

    const links = await this.postHashtagRepo.find({
      where: { hashtagId: hashtag.id },
      take: 200,
    });
    if (links.length === 0) return { items: [], nextCursor: null };

    const { allExcludedIds } = await this.graphService.getExcludedUserIds(viewerId);
    const qb = this.postRepo
      .createQueryBuilder('p')
      .where('p.id IN (:...postIds)', { postIds: links.map((l) => l.postId) })
      .andWhere('p.visibility = :vis', { vis: PostVisibility.PUBLIC });

    if (allExcludedIds.length > 0) {
      qb.andWhere('p.authorId NOT IN (:...excluded)', {
        excluded: allExcludedIds,
      });
    }

    const decoded = decodeCursor(cursor);
    if (decoded) {
      qb.andWhere(
        '(p.createdAt < :cTime OR (p.createdAt = :cTime AND p.id < :cId))',
        { cTime: new Date(decoded.createdAt), cId: decoded.id }
      );
    }

    const rows = await qb
      .orderBy('p.createdAt', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .take(limit + 1)
      .getMany();

    return this.buildPage(rows, limit, viewerId);
  }

  async getCommunitiesFeed(
    viewerId?: string | null,
    cursor?: string,
    rawLimit?: number
  ) {
    const limit = clampPageLimit(rawLimit, 20, 50);
    const { allExcludedIds } = await this.graphService.getExcludedUserIds(viewerId);

    const qb = this.postRepo
      .createQueryBuilder('p')
      .where('p.communityId IS NOT NULL')
      .andWhere('p.parentPostId IS NULL');

    if (viewerId) {
      qb.andWhere(
        `(
          p.communityId IN (
            SELECT cm."community_id" FROM "social"."community_members" cm
            WHERE cm."user_id" = :viewerId AND cm."status" = 'ACTIVE'
          )
          OR p.communityId IN (
            SELECT c."id" FROM "social"."communities" c WHERE c."is_private" = false
          )
        )`,
        { viewerId }
      );
    } else {
      qb.andWhere(
        `p.communityId IN (SELECT c."id" FROM "social"."communities" c WHERE c."is_private" = false)`
      );
    }

    if (allExcludedIds.length > 0) {
      qb.andWhere('p.authorId NOT IN (:...excluded)', {
        excluded: allExcludedIds,
      });
    }

    const decoded = decodeCursor(cursor);
    if (decoded) {
      qb.andWhere(
        '(p.createdAt < :cTime OR (p.createdAt = :cTime AND p.id < :cId))',
        { cTime: new Date(decoded.createdAt), cId: decoded.id }
      );
    }

    const rows = await qb
      .orderBy('p.createdAt', 'DESC')
      .addOrderBy('p.id', 'DESC')
      .take(limit + 1)
      .getMany();

    return this.buildPage(rows, limit, viewerId);
  }

  private async buildPage(
    rows: Post[],
    limit: number,
    viewerId?: string | null,
    includeScore = false
  ) {
    const hasMore = rows.length > limit;
    const slice = hasMore ? rows.slice(0, limit) : rows;
    const last = slice[slice.length - 1];
    const items = await this.postsService.hydratePosts(slice, viewerId);
    const lastScore = last
      ? last.likesCount * 2 + last.repliesCount * 3 + last.repostsCount * 4
      : 0;
    return {
      items,
      nextCursor:
        hasMore && last
          ? encodeCursor({
              createdAt: last.createdAt.toISOString(),
              id: last.id,
              ...(includeScore ? { score: lastScore } : {}),
            })
          : null,
    };
  }
}
