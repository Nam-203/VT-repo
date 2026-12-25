import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { PostType, PostVisibility } from '@libs/contracts';
import { SettingsService } from '../settings/settings.service';
import { SocialGraphService } from '../social-graph/social-graph.service';
import { MediaService } from '../media/media.service';
import { RealtimeNotifyService } from '../common/realtime-notify.service';
import { UserProfile } from '../profiles/user-profile.entity';
import { Post, PostMediaJson } from './post.entity';
import {
  Hashtag,
  PollOption,
  PollVote,
  PostBookmark,
  PostHashtag,
  PostLike,
  PostPoll,
  PostRepost,
} from './post-extras.entities';
import { PostsHydratorService } from './posts-hydrator.service';

const HASHTAG_REGEX = /#([a-zA-Z0-9_\u00C0-\u1EF9]{2,60})/g;
const MENTION_REGEX = /@([a-zA-Z0-9_]{3,30})/g;

export interface CreatePostInput {
  authorId: string;
  content: string;
  contentWarning?: string;
  visibility?: PostVisibility;
  pollOptions?: string[];
  media?: PostMediaJson[];
  mediaIds?: string[];
  parentPostId?: string;
  quotedPostId?: string;
  communityId?: string;
}

@Injectable()
export class PostsService {
  constructor(
    @InjectRepository(Post) private readonly postRepo: Repository<Post>,
    @InjectRepository(PostLike) private readonly likeRepo: Repository<PostLike>,
    @InjectRepository(PostRepost)
    private readonly repostRepo: Repository<PostRepost>,
    @InjectRepository(PostBookmark)
    private readonly bookmarkRepo: Repository<PostBookmark>,
    @InjectRepository(PostPoll) private readonly pollRepo: Repository<PostPoll>,
    @InjectRepository(PollOption)
    private readonly optionRepo: Repository<PollOption>,
    private readonly dataSource: DataSource,
    private readonly settingsService: SettingsService,
    private readonly graphService: SocialGraphService,
    private readonly hydrator: PostsHydratorService,
    @Optional() private readonly mediaService?: MediaService,
    @Optional() private readonly realtimeNotify?: RealtimeNotifyService
  ) {}

  hydratePosts(posts: Post[], viewerId?: string | null) {
    return this.hydrator.hydratePosts(posts, viewerId);
  }

  async createPost(input: CreatePostInput) {
    const publicConfig = await this.settingsService.getPublic();
    const maxLen = publicConfig['post.max_length'];
    const content = (input.content ?? '').trim();
    const hasIncomingMedia = Boolean(input.mediaIds?.length || input.media?.length);
    if (!content && !hasIncomingMedia) {
      throw new BadRequestException('Post content or media is required');
    }
    if (content.length > maxLen) {
      throw new BadRequestException(`Post content exceeds ${maxLen} characters`);
    }

    const pollOpts = (input.pollOptions ?? [])
      .map((o) => o.trim())
      .filter(Boolean)
      .slice(0, 4);
    const type = input.parentPostId
      ? PostType.REPLY
      : input.quotedPostId
        ? PostType.QUOTE
        : pollOpts.length >= 2
          ? PostType.POLL
          : PostType.POST;

    let rootPostId: string | null = null;
    let parentAuthorId: string | null = null;
    if (input.parentPostId) {
      const parent = await this.postRepo.findOne({ where: { id: input.parentPostId } });
      if (!parent) throw new NotFoundException('Parent post not found');
      if (await this.graphService.checkBlockedBetween(input.authorId, parent.authorId)) {
        throw new ForbiddenException('Cannot reply due to block relationship');
      }
      rootPostId = parent.rootPostId ?? parent.id;
      parentAuthorId = parent.authorId;
    }

    let quotedAuthorId: string | null = null;
    if (input.quotedPostId) {
      const quoted = await this.postRepo.findOne({ where: { id: input.quotedPostId } });
      if (!quoted) throw new NotFoundException('Quoted post not found');
      if (await this.graphService.checkBlockedBetween(input.authorId, quoted.authorId)) {
        throw new ForbiddenException('Cannot quote due to block relationship');
      }
      quotedAuthorId = quoted.authorId;
    }

    if (input.communityId) {
      const memberRows = await this.dataSource.query(
        `SELECT 1 FROM "social"."community_members" WHERE "community_id" = $1 AND "user_id" = $2 AND "status" = 'ACTIVE' LIMIT 1`,
        [input.communityId, input.authorId]
      );
      if (!memberRows.length) {
        throw new ForbiddenException(
          'You must be an active member to post in this community'
        );
      }
    }

    const resolvedMedia =
      input.mediaIds?.length && this.mediaService
        ? await this.mediaService.resolveOwnedReadyMedia(
            input.authorId,
            input.mediaIds
          )
        : (input.media ?? []);

    if (!content && resolvedMedia.length === 0) {
      throw new BadRequestException('Post content or valid media is required');
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      const post = await manager.save(
        Post,
        manager.create(Post, {
          authorId: input.authorId,
          type,
          content,
          contentWarning: input.contentWarning?.trim() || null,
          visibility: input.visibility ?? PostVisibility.PUBLIC,
          media: resolvedMedia.slice(0, publicConfig['post.max_images']),
          parentPostId: input.parentPostId ?? null,
          rootPostId,
          quotedPostId: input.quotedPostId ?? null,
          communityId: input.communityId ?? null,
        })
      );

      if (input.communityId) {
        await manager.query(
          `UPDATE "social"."communities" SET "posts_count" = "posts_count" + 1 WHERE "id" = $1`,
          [input.communityId]
        );
      }

      if (pollOpts.length >= 2) {
        const poll = await manager.save(
          PostPoll,
          manager.create(PostPoll, { postId: post.id, totalVotes: 0 })
        );
        await manager.save(
          PollOption,
          pollOpts.map((text, idx) =>
            manager.create(PollOption, {
              pollId: poll.id,
              text: text.slice(0, 120),
              votesCount: 0,
              position: idx,
            })
          )
        );
      }

      if (input.parentPostId) {
        await manager.increment(Post, { id: input.parentPostId }, 'repliesCount', 1);
      }

      await manager.increment(UserProfile, { userId: input.authorId }, 'postsCount', 1);

      const tags = Array.from(
        new Set(
          Array.from(content.matchAll(HASHTAG_REGEX)).map((m) => m[1].toLowerCase())
        )
      ).slice(0, 10);
      for (const tag of tags) {
        let hashtag = await manager.findOne(Hashtag, { where: { tag } });
        if (!hashtag) {
          hashtag = await manager.save(
            Hashtag,
            manager.create(Hashtag, { tag, postsCount: 0 })
          );
        }
        await manager.save(
          PostHashtag,
          manager.create(PostHashtag, { postId: post.id, hashtagId: hashtag.id })
        );
        await manager.increment(Hashtag, { id: hashtag.id }, 'postsCount', 1);
      }

      return post;
    });

    if (this.realtimeNotify) {
      const snippet = content ? content.slice(0, 140) : 'Đã gửi tệp đa phương tiện';
      if (parentAuthorId) {
        this.realtimeNotify.notify({
          recipientId: parentAuthorId,
          actorId: input.authorId,
          type: 'REPLY',
          entityId: input.parentPostId ?? saved.id,
          preview: `đã trả lời: "${snippet}"`,
          prefKey: 'reply',
        });
      }
      if (quotedAuthorId) {
        this.realtimeNotify.notify({
          recipientId: quotedAuthorId,
          actorId: input.authorId,
          type: 'QUOTE',
          entityId: saved.id,
          preview: `đã trích dẫn bài viết của bạn: "${snippet}"`,
          prefKey: 'repost',
        });
      }
      const mentions = Array.from(
        new Set(Array.from(content.matchAll(MENTION_REGEX)).map((m) => m[1].toLowerCase()))
      ).slice(0, 5);
      if (mentions.length > 0) {
        void this.dataSource
          .getRepository(UserProfile)
          .find({ where: { username: In(mentions) }, select: ['userId'] })
          .then((profiles) => {
            for (const p of profiles) {
              if (p.userId === parentAuthorId || p.userId === quotedAuthorId) continue;
              this.realtimeNotify?.notify({
                recipientId: p.userId,
                actorId: input.authorId,
                type: 'MENTION',
                entityId: saved.id,
                preview: `đã nhắc đến bạn: "${snippet}"`,
                prefKey: 'mention',
              });
            }
          })
          .catch(() => undefined);
      }
    }

    const [hydrated] = await this.hydrator.hydratePosts([saved], input.authorId);
    return hydrated;
  }

  async listReplies(postId: string, viewerId?: string | null) {
    const parent = await this.postRepo.findOne({ where: { id: postId } });
    if (!parent) throw new NotFoundException('Post not found');
    if (viewerId && (await this.graphService.checkBlockedBetween(viewerId, parent.authorId))) {
      throw new ForbiddenException('You cannot view this post');
    }
    const excluded = await this.graphService.getExcludedUserIds(viewerId);
    const replies = await this.postRepo.find({
      where: { parentPostId: postId },
      order: { createdAt: 'ASC' },
      take: 50,
    });
    const visible = excluded.blockedIds.length
      ? replies.filter((r) => !excluded.blockedIds.includes(r.authorId))
      : replies;
    return this.hydrator.hydratePosts(visible, viewerId);
  }

  async getPostById(id: string, viewerId?: string | null) {
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');
    if (viewerId && (await this.graphService.checkBlockedBetween(viewerId, post.authorId))) {
      throw new ForbiddenException('You cannot view this post');
    }
    const [hydrated] = await this.hydrator.hydratePosts([post], viewerId);
    return hydrated;
  }

  async updatePost(id: string, userId: string, content: string) {
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');
    if (post.authorId !== userId) {
      throw new ForbiddenException('You can only edit your own posts');
    }
    const maxLen = (await this.settingsService.getPublic())['post.max_length'];
    const trimmed = (content ?? '').trim();
    if (!trimmed || trimmed.length > maxLen) {
      throw new BadRequestException(`Content must be 1-${maxLen} characters`);
    }
    post.content = trimmed;
    await this.postRepo.save(post);
    const [hydrated] = await this.hydrator.hydratePosts([post], userId);
    return hydrated;
  }

  async deletePost(id: string, userId: string) {
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) throw new NotFoundException('Post not found');
    if (post.authorId !== userId) {
      throw new ForbiddenException('You can only delete your own posts');
    }
    await this.dataSource.transaction(async (manager) => {
      await manager.softDelete(Post, id);
      await manager.query(
        `UPDATE "social"."user_profiles" SET "posts_count" = GREATEST(0, "posts_count" - 1) WHERE "user_id" = $1`,
        [post.authorId]
      );
      if (post.parentPostId) {
        await manager.query(
          `UPDATE "social"."posts" SET "replies_count" = GREATEST(0, "replies_count" - 1) WHERE "id" = $1`,
          [post.parentPostId]
        );
      }
      if (post.communityId) {
        await manager.query(
          `UPDATE "social"."communities" SET "posts_count" = GREATEST(0, "posts_count" - 1) WHERE "id" = $1`,
          [post.communityId]
        );
      }
    });
    return { status: 'DELETED' };
  }

  async toggleReaction(
    postId: string,
    userId: string,
    kind: 'like' | 'repost',
    add: boolean
  ) {
    const post = await this.postRepo.findOne({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found');
    if (add && (await this.graphService.checkBlockedBetween(userId, post.authorId))) {
      throw new ForbiddenException('Interaction blocked');
    }
    const repo = kind === 'like' ? this.likeRepo : this.repostRepo;
    const col = kind === 'like' ? 'likes_count' : 'reposts_count';

    await this.dataSource.transaction(async (manager) => {
      const entity = kind === 'like' ? PostLike : PostRepost;
      const existing = await manager.findOne(entity, { where: { postId, userId } });
      if (add && !existing) {
        await manager.save(entity, manager.create(entity, { postId, userId }));
        await manager.query(
          `UPDATE "social"."posts" SET "${col}" = "${col}" + 1 WHERE "id" = $1`,
          [postId]
        );
      } else if (!add && existing) {
        await manager.delete(entity, { postId, userId });
        await manager.query(
          `UPDATE "social"."posts" SET "${col}" = GREATEST(0, "${col}" - 1) WHERE "id" = $1`,
          [postId]
        );
      }
    });
    void repo;
    if (add && this.realtimeNotify) {
      this.realtimeNotify.notify({
        recipientId: post.authorId,
        actorId: userId,
        type: kind === 'like' ? 'LIKE' : 'REPOST',
        entityId: postId,
        preview:
          kind === 'like'
            ? 'đã thích bài viết của bạn'
            : 'đã đăng lại bài viết của bạn',
        prefKey: kind === 'like' ? 'like' : 'repost',
      });
    }
    return { status: add ? 'OK' : 'REMOVED' };
  }

  async setBookmark(postId: string, userId: string, add: boolean) {
    if (add) {
      const existing = await this.bookmarkRepo.findOne({ where: { postId, userId } });
      if (!existing) {
        await this.bookmarkRepo.save(this.bookmarkRepo.create({ postId, userId }));
      }
    } else {
      await this.bookmarkRepo.delete({ postId, userId });
    }
    return { status: add ? 'BOOKMARKED' : 'REMOVED' };
  }

  async listBookmarks(userId: string, rawType?: string) {
    const type = (rawType ?? 'all').toLowerCase();
    const includePosts = type === 'all' || type === 'posts';
    const includeReels = type === 'all' || type === 'reels';

    const items: Array<Record<string, unknown> & { bookmarkedAt: string }> = [];

    if (includePosts) {
      const rows = await this.bookmarkRepo.find({
        where: { userId },
        order: { createdAt: 'DESC' },
        take: 50,
      });
      if (rows.length > 0) {
        const posts = await this.postRepo.find({
          where: { id: In(rows.map((r) => r.postId)) },
        });
        const hydrated = await this.hydrator.hydratePosts(posts, userId);
        const postMap = new Map(hydrated.map((p) => [p.id, p]));
        for (const r of rows) {
          const p = postMap.get(r.postId);
          if (!p) continue;
          items.push({
            ...p,
            bookmarkKind: 'POST',
            bookmarkedAt: r.createdAt.toISOString(),
          });
        }
      }
    }

    if (includeReels) {
      const reelRows = await this.dataSource.query(
        `
        SELECT r."id", r."author_id" AS "authorId", r."video_url" AS "videoUrl",
               r."thumbnail_url" AS "thumbnailUrl", r."caption",
               r."views_count" AS "viewsCount", r."likes_count" AS "likesCount",
               r."comments_count" AS "commentsCount", r."created_at" AS "createdAt",
               p."display_name" AS "authorName", p."username" AS "authorUsername",
               p."avatar_url" AS "authorAvatar",
               rb."created_at" AS "bookmarkedAt"
        FROM "social"."reel_bookmarks" rb
        INNER JOIN "social"."reels" r ON r."id" = rb."reel_id" AND r."deleted_at" IS NULL
        LEFT JOIN "social"."user_profiles" p ON p."user_id" = r."author_id"
        WHERE rb."user_id" = $1
        ORDER BY rb."created_at" DESC
        LIMIT 50
        `,
        [userId]
      );
      for (const row of reelRows) {
        items.push({
          id: String(row.id),
          bookmarkKind: 'REEL',
          authorId: String(row.authorId),
          authorName: String(row.authorName ?? 'Thành viên'),
          authorUsername: String(row.authorUsername ?? 'user'),
          authorAvatar: (row.authorAvatar as string | null) ?? null,
          videoUrl: String(row.videoUrl),
          thumbnailUrl: (row.thumbnailUrl as string | null) ?? null,
          content: String(row.caption ?? ''),
          caption: String(row.caption ?? ''),
          viewsCount: Number(row.viewsCount ?? 0),
          likesCount: Number(row.likesCount ?? 0),
          commentsCount: Number(row.commentsCount ?? 0),
          createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
          bookmarkedAt: row.bookmarkedAt instanceof Date ? row.bookmarkedAt.toISOString() : String(row.bookmarkedAt),
        });
      }
    }

    items.sort((a, b) => Date.parse(b.bookmarkedAt) - Date.parse(a.bookmarkedAt));
    return items;
  }

  async votePoll(postId: string, optionId: string, userId: string) {
    const poll = await this.pollRepo.findOne({ where: { postId } });
    if (!poll) throw new NotFoundException('Poll not found');
    const option = await this.optionRepo.findOne({
      where: { id: optionId, pollId: poll.id },
    });
    if (!option) throw new NotFoundException('Poll option not found');

    await this.dataSource.transaction(async (manager) => {
      const existing = await manager.findOne(PollVote, {
        where: { pollId: poll.id, userId },
      });
      if (existing) {
        throw new ConflictException('You have already voted on this poll');
      }
      await manager.save(
        PollVote,
        manager.create(PollVote, { pollId: poll.id, optionId, userId })
      );
      await manager.increment(PollOption, { id: optionId }, 'votesCount', 1);
      await manager.increment(PostPoll, { id: poll.id }, 'totalVotes', 1);
    });
    return this.getPostById(postId, userId);
  }

  async listUserPosts(
    username: string,
    viewerId?: string | null,
    rawTab?: string
  ) {
    const profile = await this.dataSource
      .getRepository(UserProfile)
      .findOne({ where: { username: username.trim().toLowerCase() } });
    if (!profile) return [];

    const isOwner = Boolean(viewerId && viewerId === profile.userId);
    if (!isOwner && viewerId) {
      if (await this.graphService.checkBlockedBetween(viewerId, profile.userId)) {
        return [];
      }
    }

    if (profile.isPrivate && !isOwner) {
      if (!viewerId) return [];
      const followRows = await this.dataSource.query(
        `SELECT 1 FROM "social"."user_follows" WHERE "follower_id" = $1 AND "following_id" = $2 LIMIT 1`,
        [viewerId, profile.userId]
      );
      if (!followRows.length) return [];
    }

    const tab = (rawTab ?? 'posts').toLowerCase();
    if (tab === 'likes') {
      if (!isOwner) return [];
      const likeRows = await this.likeRepo.find({
        where: { userId: profile.userId },
        order: { createdAt: 'DESC' },
        take: 40,
      });
      if (likeRows.length === 0) return [];
      const posts = await this.postRepo.find({
        where: { id: In(likeRows.map((l) => l.postId)) },
      });
      const byId = new Map(posts.map((p) => [p.id, p]));
      const ordered = likeRows
        .map((l) => byId.get(l.postId))
        .filter((p): p is Post => Boolean(p));
      return this.hydrator.hydratePosts(ordered, viewerId);
    }

    const qb = this.postRepo
      .createQueryBuilder('p')
      .where('p.authorId = :authorId', { authorId: profile.userId });

    if (tab === 'replies') {
      qb.andWhere('p.parentPostId IS NOT NULL');
    } else if (tab === 'media') {
      qb.andWhere('jsonb_array_length(COALESCE(p.media, \'[]\'::jsonb)) > 0');
    } else {
      qb.andWhere('p.parentPostId IS NULL');
    }

    const posts = await qb.orderBy('p.createdAt', 'DESC').take(30).getMany();
    return this.hydrator.hydratePosts(posts, viewerId);
  }
}
