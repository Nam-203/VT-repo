import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, LessThan, Not, Repository } from 'typeorm';
import { RedisService } from '@libs/common';
import { MediaService } from '../media/media.service';
import { SocialGraphService } from '../social-graph/social-graph.service';
import { RealtimeNotifyService } from '../common/realtime-notify.service';
import { UserProfile } from '../profiles/user-profile.entity';
import { Reel, ReelBookmark, ReelComment, ReelLike } from './reel.entities';

@Injectable()
export class ReelsService {
  constructor(
    @InjectRepository(Reel) private readonly reelRepo: Repository<Reel>,
    @InjectRepository(ReelLike) private readonly likeRepo: Repository<ReelLike>,
    @InjectRepository(ReelBookmark)
    private readonly bookmarkRepo: Repository<ReelBookmark>,
    @InjectRepository(ReelComment)
    private readonly commentRepo: Repository<ReelComment>,
    @InjectRepository(UserProfile)
    private readonly profileRepo: Repository<UserProfile>,
    private readonly dataSource: DataSource,
    private readonly mediaService: MediaService,
    private readonly graphService: SocialGraphService,
    @Optional() private readonly realtimeNotify?: RealtimeNotifyService,
    @Optional() private readonly redisService?: RedisService
  ) {}

  async createReel(input: {
    authorId: string;
    mediaAssetId: string;
    caption?: string;
    durationSeconds?: number;
  }) {
    if (!input.mediaAssetId) {
      throw new BadRequestException('mediaAssetId is required');
    }
    const asset = await this.mediaService.getAsset(
      input.mediaAssetId,
      input.authorId
    );
    if (asset.ownerId !== input.authorId) {
      throw new ForbiddenException('You do not own this video asset');
    }
    if (asset.status !== 'READY') {
      throw new BadRequestException('Video asset is not ready');
    }
    if (!asset.mimeType.startsWith('video/')) {
      throw new BadRequestException('Reels require a video media asset');
    }
    if (!asset.publicUrl) {
      throw new BadRequestException('Video URL is missing');
    }

    const reel = await this.reelRepo.save(
      this.reelRepo.create({
        authorId: input.authorId,
        mediaAssetId: input.mediaAssetId,
        videoUrl: asset.publicUrl,
        caption: (input.caption ?? '').trim().slice(0, 500),
        durationSeconds: Math.max(0, Math.min(300, Math.round(Number(input.durationSeconds) || 0))),
      })
    );

    const [hydrated] = await this.hydrate([reel], input.authorId);
    return hydrated;
  }

  async listReels(input: {
    viewerId?: string | null;
    cursor?: string;
    limit?: number;
    authorUsername?: string;
  }) {
    const limit = Math.min(30, Math.max(1, Number(input.limit) || 12));
    const where: Record<string, unknown> = {};

    if (input.authorUsername?.trim()) {
      const profile = await this.profileRepo.findOne({
        where: { username: input.authorUsername.trim().toLowerCase() },
      });
      if (!profile) return { items: [], nextCursor: null };
      const isOwner = Boolean(input.viewerId && input.viewerId === profile.userId);
      if (!isOwner && input.viewerId) {
        if (await this.graphService.checkBlockedBetween(input.viewerId, profile.userId)) {
          return { items: [], nextCursor: null };
        }
      }
      if (profile.isPrivate && !isOwner) {
        if (!input.viewerId) return { items: [], nextCursor: null };
        const followRows = await this.dataSource.query(
          `SELECT 1 FROM "social"."user_follows" WHERE "follower_id" = $1 AND "following_id" = $2 LIMIT 1`,
          [input.viewerId, profile.userId]
        );
        if (!followRows.length) return { items: [], nextCursor: null };
      }
      where.authorId = profile.userId;
    } else {
      const { allExcludedIds } = await this.graphService.getExcludedUserIds(
        input.viewerId
      );
      if (allExcludedIds.length > 0) {
        where.authorId = Not(In(allExcludedIds));
      }
    }

    if (input.cursor) {
      const parsed = new Date(input.cursor);
      if (!Number.isNaN(parsed.getTime())) {
        where.createdAt = LessThan(parsed);
      }
    }

    const rows = await this.reelRepo.find({
      where,
      order: { createdAt: 'DESC' },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const items = await this.hydrate(page, input.viewerId);
    return {
      items,
      nextCursor: hasMore
        ? page[page.length - 1].createdAt.toISOString()
        : null,
    };
  }

  async toggleLike(reelId: string, userId: string, add: boolean) {
    const reel = await this.reelRepo.findOne({ where: { id: reelId } });
    if (!reel) throw new NotFoundException('Reel not found');
    await this.dataSource.transaction(async (manager) => {
      const exists = await manager.findOne(ReelLike, {
        where: { reelId, userId },
      });
      if (add && !exists) {
        await manager.save(ReelLike, manager.create(ReelLike, { reelId, userId }));
        await manager.query(
          `UPDATE "social"."reels" SET "likes_count" = "likes_count" + 1 WHERE "id" = $1`,
          [reelId]
        );
      } else if (!add && exists) {
        await manager.delete(ReelLike, { reelId, userId });
        await manager.query(
          `UPDATE "social"."reels" SET "likes_count" = GREATEST(0, "likes_count" - 1) WHERE "id" = $1`,
          [reelId]
        );
      }
    });
    if (add) {
      this.realtimeNotify?.notify({
        recipientId: reel.authorId,
        actorId: userId,
        type: 'LIKE',
        entityId: reelId,
        preview: 'đã thích video Reels của bạn',
        prefKey: 'like',
      });
    }
    return { status: add ? 'LIKED' : 'UNLIKED' };
  }

  async toggleBookmark(reelId: string, userId: string, add: boolean) {
    const reel = await this.reelRepo.findOne({ where: { id: reelId } });
    if (!reel) throw new NotFoundException('Reel not found');
    await this.dataSource.transaction(async (manager) => {
      const exists = await manager.findOne(ReelBookmark, {
        where: { reelId, userId },
      });
      if (add && !exists) {
        await manager.save(
          ReelBookmark,
          manager.create(ReelBookmark, { reelId, userId })
        );
        await manager.query(
          `UPDATE "social"."reels" SET "bookmarks_count" = "bookmarks_count" + 1 WHERE "id" = $1`,
          [reelId]
        );
      } else if (!add && exists) {
        await manager.delete(ReelBookmark, { reelId, userId });
        await manager.query(
          `UPDATE "social"."reels" SET "bookmarks_count" = GREATEST(0, "bookmarks_count" - 1) WHERE "id" = $1`,
          [reelId]
        );
      }
    });
    return { status: add ? 'BOOKMARKED' : 'UNBOOKMARKED' };
  }

  async listComments(reelId: string) {
    const rows = await this.commentRepo.find({
      where: { reelId },
      order: { createdAt: 'ASC' },
      take: 100,
    });
    if (rows.length === 0) return [];
    const authorIds = Array.from(new Set(rows.map((r) => r.authorId)));
    const profiles = await this.profileRepo.find({
      where: { userId: In(authorIds) },
    });
    const map = new Map(profiles.map((p) => [p.userId, p]));
    return rows.map((r) => {
      const p = map.get(r.authorId);
      return {
        id: r.id,
        reelId: r.reelId,
        authorId: r.authorId,
        authorName: p?.displayName ?? 'Thành viên',
        authorUsername: p?.username ?? 'user',
        authorAvatar: p?.avatarUrl ?? null,
        content: r.content,
        createdAt: r.createdAt.toISOString(),
      };
    });
  }

  async createComment(reelId: string, authorId: string, content: string) {
    const trimmed = (content ?? '').trim();
    if (!trimmed) {
      throw new BadRequestException('Comment content is required');
    }
    const reel = await this.reelRepo.findOne({ where: { id: reelId } });
    if (!reel) throw new NotFoundException('Reel not found');

    const saved = await this.dataSource.transaction(async (manager) => {
      const c = await manager.save(
        ReelComment,
        manager.create(ReelComment, {
          reelId,
          authorId,
          content: trimmed.slice(0, 500),
        })
      );
      await manager.query(
        `UPDATE "social"."reels" SET "comments_count" = "comments_count" + 1 WHERE "id" = $1`,
        [reelId]
      );
      return c;
    });

    this.realtimeNotify?.notify({
      recipientId: reel.authorId,
      actorId: authorId,
      type: 'REPLY',
      entityId: reelId,
      preview: `đã bình luận Reels: "${trimmed.slice(0, 100)}"`,
      prefKey: 'reply',
    });

    const p = await this.profileRepo.findOne({ where: { userId: authorId } });
    return {
      id: saved.id,
      reelId: saved.reelId,
      authorId: saved.authorId,
      authorName: p?.displayName ?? 'Thành viên',
      authorUsername: p?.username ?? 'user',
      authorAvatar: p?.avatarUrl ?? null,
      content: saved.content,
      createdAt: saved.createdAt.toISOString(),
    };
  }

  async recordView(reelId: string, viewerKey?: string) {
    if (viewerKey && this.redisService) {
      const acquired = await this.redisService
        .acquireLock(`reel:view:${reelId}:${viewerKey}`, 300)
        .catch(() => true);
      if (!acquired) return { status: 'DEBOUNCED' };
    }
    await this.dataSource.query(
      `UPDATE "social"."reels" SET "views_count" = "views_count" + 1 WHERE "id" = $1`,
      [reelId]
    );
    return { status: 'OK' };
  }

  async deleteReel(reelId: string, userId: string) {
    const reel = await this.reelRepo.findOne({ where: { id: reelId } });
    if (!reel) throw new NotFoundException('Reel not found');
    if (reel.authorId !== userId) {
      throw new ForbiddenException('You can only delete your own reels');
    }
    await this.reelRepo.softDelete(reelId);
    return { status: 'DELETED' };
  }

  private async hydrate(reels: Reel[], viewerId?: string | null) {
    if (reels.length === 0) return [];
    const authorIds = Array.from(new Set(reels.map((r) => r.authorId)));
    const reelIds = reels.map((r) => r.id);
    const [profiles, likes, bookmarks] = await Promise.all([
      this.profileRepo.find({ where: { userId: In(authorIds) } }),
      viewerId
        ? this.likeRepo.find({ where: { userId: viewerId, reelId: In(reelIds) } })
        : Promise.resolve([]),
      viewerId
        ? this.bookmarkRepo.find({ where: { userId: viewerId, reelId: In(reelIds) } })
        : Promise.resolve([]),
    ]);
    const pMap = new Map(profiles.map((p) => [p.userId, p]));
    const likedSet = new Set(likes.map((l) => l.reelId));
    const bookmarkedSet = new Set(bookmarks.map((b) => b.reelId));
    return reels.map((r) => {
      const p = pMap.get(r.authorId);
      return {
        id: r.id,
        authorId: r.authorId,
        authorName: p?.displayName ?? 'Thành viên',
        authorUsername: p?.username ?? 'user',
        authorAvatar: p?.avatarUrl ?? null,
        videoUrl: r.videoUrl,
        thumbnailUrl: r.thumbnailUrl,
        caption: r.caption,
        durationSeconds: r.durationSeconds,
        viewsCount: r.viewsCount,
        likesCount: r.likesCount,
        commentsCount: r.commentsCount,
        bookmarksCount: r.bookmarksCount,
        isLiked: likedSet.has(r.id),
        isBookmarked: bookmarkedSet.has(r.id),
        createdAt: r.createdAt.toISOString(),
      };
    });
  }
}
