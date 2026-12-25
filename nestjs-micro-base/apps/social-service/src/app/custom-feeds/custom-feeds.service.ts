import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Post } from '../posts/post.entity';
import { PostsService } from '../posts/posts.service';
import { SocialGraphService } from '../social-graph/social-graph.service';
import { CustomFeed } from './custom-feed.entity';

@Injectable()
export class CustomFeedsService {
  constructor(
    @InjectRepository(CustomFeed)
    private readonly feedRepo: Repository<CustomFeed>,
    @InjectRepository(Post)
    private readonly postRepo: Repository<Post>,
    private readonly postsService: PostsService,
    private readonly graphService: SocialGraphService,
    private readonly dataSource: DataSource
  ) {}

  async list(ownerId: string) {
    const rows = await this.feedRepo.find({
      where: { ownerId },
      order: { updatedAt: 'DESC' },
      take: 30,
    });
    return rows.map((f) => this.serialize(f));
  }

  async create(input: {
    ownerId: string;
    name: string;
    description?: string;
    hashtags?: string[];
    communityIds?: string[];
    authorIds?: string[];
    isPublic?: boolean;
  }) {
    const name = (input.name ?? '').trim();
    if (!name || name.length > 80) {
      throw new BadRequestException('Feed name must be 1-80 characters');
    }
    const hashtags = Array.from(
      new Set(
        (input.hashtags ?? [])
          .map((t) => t.replace(/^#/, '').trim().toLowerCase())
          .filter(Boolean)
      )
    ).slice(0, 15);
    const authorIds = Array.from(new Set(input.authorIds ?? [])).slice(0, 30);
    const communityIds = Array.from(new Set(input.communityIds ?? [])).slice(0, 15);

    const saved = await this.feedRepo.save(
      this.feedRepo.create({
        ownerId: input.ownerId,
        name,
        description: input.description?.trim().slice(0, 240) || null,
        hashtags,
        communityIds,
        authorIds,
        isPublic: Boolean(input.isPublic),
      })
    );
    return this.serialize(saved);
  }

  async remove(id: string, ownerId: string) {
    const feed = await this.feedRepo.findOne({ where: { id } });
    if (!feed) throw new NotFoundException('Custom feed not found');
    if (feed.ownerId !== ownerId) {
      throw new ForbiddenException('You can only delete your own custom feeds');
    }
    await this.feedRepo.delete({ id });
    return { status: 'DELETED' };
  }

  async getFeedPosts(id: string, viewerId?: string | null, limit = 25) {
    const feed = await this.feedRepo.findOne({ where: { id } });
    if (!feed) throw new NotFoundException('Custom feed not found');
    if (!feed.isPublic && feed.ownerId !== viewerId) {
      throw new ForbiddenException('This custom feed is private');
    }

    const { allExcludedIds } = await this.graphService.getExcludedUserIds(viewerId);
    const qb = this.postRepo
      .createQueryBuilder('p')
      .where('p.deletedAt IS NULL')
      .andWhere('p.parentPostId IS NULL');

    const conditions: string[] = [];
    const params: Record<string, unknown> = {};

    if (feed.authorIds?.length) {
      conditions.push('p.authorId IN (:...authorIds)');
      params.authorIds = feed.authorIds;
    }
    if (feed.communityIds?.length) {
      conditions.push('p.communityId IN (:...communityIds)');
      params.communityIds = feed.communityIds;
    }
    if (feed.hashtags?.length) {
      const tagRows = await this.dataSource.query(
        `
        SELECT DISTINCT ph."post_id" AS "postId"
        FROM "social"."post_hashtags" ph
        INNER JOIN "social"."hashtags" h ON h."id" = ph."hashtag_id"
        WHERE lower(h."tag") = ANY($1::text[])
        LIMIT 200
        `,
        [feed.hashtags]
      );
      const ids = tagRows.map((r: { postId: string }) => r.postId);
      if (ids.length > 0) {
        conditions.push('p.id IN (:...tagPostIds)');
        params.tagPostIds = ids;
      }
    }

    if (conditions.length === 0) {
      return { items: [], nextCursor: null };
    }
    qb.andWhere(`(${conditions.join(' OR ')})`, params);

    if (allExcludedIds.length > 0) {
      qb.andWhere('p.authorId NOT IN (:...excluded)', { excluded: allExcludedIds });
    }

    const posts = await qb
      .orderBy('p.createdAt', 'DESC')
      .take(Math.min(50, Math.max(1, limit)))
      .getMany();

    const items = await this.postsService.hydratePosts(posts, viewerId);
    return { items, nextCursor: null };
  }

  private serialize(f: CustomFeed) {
    return {
      id: f.id,
      ownerId: f.ownerId,
      name: f.name,
      description: f.description,
      hashtags: f.hashtags ?? [],
      communityIds: f.communityIds ?? [],
      authorIds: f.authorIds ?? [],
      isPublic: f.isPublic,
      createdAt: f.createdAt.toISOString(),
    };
  }
}
