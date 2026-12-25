import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, LessThanOrEqual, Repository } from 'typeorm';
import { PostsService } from '../posts/posts.service';
import { PostDraft } from './post-draft.entity';

@Injectable()
export class CreatorService {
  constructor(
    @InjectRepository(PostDraft)
    private readonly draftRepo: Repository<PostDraft>,
    private readonly postsService: PostsService,
    private readonly dataSource: DataSource
  ) {}

  async listDrafts(authorId: string) {
    const rows = await this.draftRepo.find({
      where: { authorId },
      order: { updatedAt: 'DESC' },
      take: 50,
    });
    return rows.map((d) => ({
      id: d.id,
      content: d.content,
      contentWarning: d.contentWarning,
      mediaIds: d.mediaIds ?? [],
      pollOptions: d.pollOptions ?? [],
      scheduledAt: d.scheduledAt?.toISOString() ?? null,
      status: d.status,
      publishedPostId: d.publishedPostId,
      updatedAt: d.updatedAt.toISOString(),
    }));
  }

  async saveDraft(input: {
    authorId: string;
    id?: string;
    content: string;
    contentWarning?: string | null;
    mediaIds?: string[];
    pollOptions?: string[];
    scheduledAt?: string | null;
  }) {
    const content = (input.content ?? '').trim();
    if (!content && !(input.mediaIds?.length)) {
      throw new BadRequestException('Draft content or media is required');
    }

    let scheduledAt: Date | null = null;
    if (input.scheduledAt) {
      const parsed = new Date(input.scheduledAt);
      if (Number.isNaN(parsed.getTime())) {
        throw new BadRequestException('Invalid scheduledAt timestamp');
      }
      scheduledAt = parsed;
    }

    let draft: PostDraft;
    if (input.id) {
      const existing = await this.draftRepo.findOne({ where: { id: input.id } });
      if (!existing) throw new NotFoundException('Draft not found');
      if (existing.authorId !== input.authorId) {
        throw new ForbiddenException('You can only edit your own drafts');
      }
      if (existing.status === 'PUBLISHED') {
        throw new BadRequestException('Cannot edit an already published draft');
      }
      draft = existing;
    } else {
      draft = this.draftRepo.create({ authorId: input.authorId });
    }

    draft.content = content;
    draft.contentWarning = input.contentWarning?.trim() || null;
    draft.mediaIds = Array.isArray(input.mediaIds) ? input.mediaIds.slice(0, 4) : [];
    draft.pollOptions = Array.isArray(input.pollOptions)
      ? input.pollOptions.map((o) => o.trim()).filter(Boolean).slice(0, 4)
      : [];
    draft.scheduledAt = scheduledAt;
    draft.status = scheduledAt ? 'SCHEDULED' : 'DRAFT';

    const saved = await this.draftRepo.save(draft);
    return {
      id: saved.id,
      content: saved.content,
      contentWarning: saved.contentWarning,
      mediaIds: saved.mediaIds,
      pollOptions: saved.pollOptions,
      scheduledAt: saved.scheduledAt?.toISOString() ?? null,
      status: saved.status,
      publishedPostId: saved.publishedPostId,
      updatedAt: saved.updatedAt.toISOString(),
    };
  }

  async deleteDraft(id: string, authorId: string) {
    const draft = await this.draftRepo.findOne({ where: { id } });
    if (!draft) throw new NotFoundException('Draft not found');
    if (draft.authorId !== authorId) {
      throw new ForbiddenException('You can only delete your own drafts');
    }
    await this.draftRepo.delete({ id });
    return { status: 'DELETED' };
  }

  async publishDraft(id: string, authorId: string) {
    const draft = await this.draftRepo.findOne({ where: { id } });
    if (!draft) throw new NotFoundException('Draft not found');
    if (draft.authorId !== authorId) {
      throw new ForbiddenException('You can only publish your own drafts');
    }
    if (draft.status === 'PUBLISHED' && draft.publishedPostId) {
      return { status: 'PUBLISHED', postId: draft.publishedPostId };
    }
    const post = await this.postsService.createPost({
      authorId: draft.authorId,
      content: draft.content,
      contentWarning: draft.contentWarning ?? undefined,
      mediaIds: draft.mediaIds?.length ? draft.mediaIds : undefined,
      pollOptions: draft.pollOptions?.length ? draft.pollOptions : undefined,
    });
    draft.status = 'PUBLISHED';
    draft.publishedPostId = post.id;
    await this.draftRepo.save(draft);
    return { status: 'PUBLISHED', postId: post.id, post };
  }

  async publishDueScheduledDrafts(): Promise<{ publishedCount: number }> {
    const due = await this.draftRepo.find({
      where: {
        status: 'SCHEDULED',
        scheduledAt: LessThanOrEqual(new Date()),
      },
      take: 20,
    });
    let publishedCount = 0;
    for (const draft of due) {
      const claimed = await this.draftRepo.update(
        { id: draft.id, status: 'SCHEDULED' },
        { status: 'PUBLISHED' }
      );
      if (!claimed.affected) continue;
      try {
        const post = await this.postsService.createPost({
          authorId: draft.authorId,
          content: draft.content,
          contentWarning: draft.contentWarning ?? undefined,
          mediaIds: draft.mediaIds?.length ? draft.mediaIds : undefined,
          pollOptions: draft.pollOptions?.length ? draft.pollOptions : undefined,
        });
        await this.draftRepo.update({ id: draft.id }, { publishedPostId: post.id });
        publishedCount += 1;
      } catch {
        await this.draftRepo
          .update({ id: draft.id }, { status: 'SCHEDULED' })
          .catch(() => undefined);
      }
    }
    return { publishedCount };
  }

  async getAnalytics(authorId: string) {
    const [postAgg] = await this.dataSource.query(
      `
      SELECT COUNT(*)::int AS "totalPosts",
             COALESCE(SUM("likes_count"), 0)::int AS "totalLikes",
             COALESCE(SUM("replies_count"), 0)::int AS "totalReplies",
             COALESCE(SUM("reposts_count"), 0)::int AS "totalReposts"
      FROM "social"."posts"
      WHERE "author_id" = $1 AND "deleted_at" IS NULL
      `,
      [authorId]
    );
    const [reelAgg] = await this.dataSource.query(
      `
      SELECT COUNT(*)::int AS "totalReels",
             COALESCE(SUM("views_count"), 0)::int AS "totalReelViews"
      FROM "social"."reels"
      WHERE "author_id" = $1 AND "deleted_at" IS NULL
      `,
      [authorId]
    );
    const [profileRow] = await this.dataSource.query(
      `SELECT COALESCE("followers_count", 0)::int AS "followersCount" FROM "social"."user_profiles" WHERE "user_id" = $1 LIMIT 1`,
      [authorId]
    );
    const topPosts = await this.dataSource.query(
      `
      SELECT "id", LEFT("content", 120) AS "content",
             "likes_count" AS "likesCount",
             "replies_count" AS "repliesCount",
             "reposts_count" AS "repostsCount",
             "created_at" AS "createdAt"
      FROM "social"."posts"
      WHERE "author_id" = $1 AND "deleted_at" IS NULL
      ORDER BY ("likes_count" + "replies_count" * 2 + "reposts_count" * 2) DESC, "created_at" DESC
      LIMIT 5
      `,
      [authorId]
    );

    return {
      totalPosts: postAgg?.totalPosts ?? 0,
      totalLikes: postAgg?.totalLikes ?? 0,
      totalReplies: postAgg?.totalReplies ?? 0,
      totalReposts: postAgg?.totalReposts ?? 0,
      totalReels: reelAgg?.totalReels ?? 0,
      totalReelViews: reelAgg?.totalReelViews ?? 0,
      followersCount: profileRow?.followersCount ?? 0,
      topPosts: topPosts.map((r: Record<string, unknown>) => ({
        id: String(r.id),
        content: String(r.content ?? ''),
        likesCount: Number(r.likesCount ?? 0),
        repliesCount: Number(r.repliesCount ?? 0),
        repostsCount: Number(r.repostsCount ?? 0),
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
      })),
    };
  }
}
