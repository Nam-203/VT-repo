import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Not, Repository } from 'typeorm';
import { DOMAIN_TOPICS, FollowRequestStatus } from '@libs/contracts';
import { KafkaService, RedisService } from '@libs/common';
import { RealtimeNotifyService } from '../common/realtime-notify.service';
import { UserProfile } from '../profiles/user-profile.entity';
import {
  FollowRequest,
  UserBlock,
  UserFollow,
  UserMute,
} from './social-graph.entities';

@Injectable()
export class SocialGraphService {
  constructor(
    @InjectRepository(UserFollow)
    private readonly followRepo: Repository<UserFollow>,
    @InjectRepository(FollowRequest)
    private readonly requestRepo: Repository<FollowRequest>,
    @InjectRepository(UserBlock)
    private readonly blockRepo: Repository<UserBlock>,
    @InjectRepository(UserMute)
    private readonly muteRepo: Repository<UserMute>,
    @InjectRepository(UserProfile)
    private readonly profileRepo: Repository<UserProfile>,
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
    private readonly kafkaService: KafkaService,
    @Optional() private readonly realtimeNotify?: RealtimeNotifyService
  ) {}

  async checkBlockedBetween(userA: string, userB: string): Promise<boolean> {
    if (!userA || !userB || userA === userB) return false;
    if (typeof this.redisService?.isBlockedBetweenCached === 'function') {
      const cachedHit = await this.redisService.isBlockedBetweenCached(userA, userB);
      if (cachedHit) return true;
    }
    const found = await this.blockRepo.findOne({
      where: [
        { blockerId: userA, blockedId: userB },
        { blockerId: userB, blockedId: userA },
      ],
    });
    if (found) {
      await this.redisService
        ?.addBlockedUser?.(found.blockerId, found.blockedId)
        .catch(() => undefined);
      return true;
    }
    return false;
  }

  async getExcludedUserIds(viewerId?: string | null): Promise<{
    blockedIds: string[];
    mutedIds: string[];
    allExcludedIds: string[];
  }> {
    if (!viewerId) {
      return { blockedIds: [], mutedIds: [], allExcludedIds: [] };
    }
    const [blocks, mutes] = await Promise.all([
      this.blockRepo.find({
        where: [{ blockerId: viewerId }, { blockedId: viewerId }],
      }),
      this.muteRepo.find({ where: { muterId: viewerId } }),
    ]);
    const blockedSet = new Set<string>();
    for (const b of blocks) {
      blockedSet.add(b.blockerId === viewerId ? b.blockedId : b.blockerId);
    }
    const mutedIds = mutes.map((m) => m.mutedId);
    const blockedIds = Array.from(blockedSet);
    return {
      blockedIds,
      mutedIds,
      allExcludedIds: Array.from(new Set([...blockedIds, ...mutedIds])),
    };
  }

  async getFollowingIds(viewerId: string): Promise<string[]> {
    const rows = await this.followRepo.find({
      where: { followerId: viewerId },
      select: ['followingId'],
    });
    return rows.map((r) => r.followingId);
  }

  async follow(followerId: string, targetId: string) {
    if (followerId === targetId) {
      throw new BadRequestException('Cannot follow yourself');
    }
    if (await this.checkBlockedBetween(followerId, targetId)) {
      throw new ForbiddenException('Cannot follow due to block relationship');
    }
    const target = await this.profileRepo.findOne({
      where: { userId: targetId },
    });
    if (!target) throw new NotFoundException('Target user profile not found');

    const existing = await this.followRepo.findOne({
      where: { followerId, followingId: targetId },
    });
    if (existing) {
      return { status: 'FOLLOWING' };
    }

    if (target.isPrivate) {
      const existingReq = await this.requestRepo.findOne({
        where: { requesterId: followerId, targetId },
      });
      if (existingReq) {
        if (existingReq.status !== FollowRequestStatus.PENDING) {
          existingReq.status = FollowRequestStatus.PENDING;
          await this.requestRepo.save(existingReq);
        }
        return { status: 'REQUESTED', requestId: existingReq.id };
      }
      const req = await this.requestRepo.save(
        this.requestRepo.create({
          requesterId: followerId,
          targetId,
          status: FollowRequestStatus.PENDING,
        })
      );
      this.kafkaService.emit(DOMAIN_TOPICS.SOCIAL_EVENTS, {
        eventType: 'follow.requested',
        requesterId: followerId,
        targetId,
      });
      this.realtimeNotify?.notify({
        recipientId: targetId,
        actorId: followerId,
        type: 'FOLLOW_REQUEST',
        entityId: req.id,
        preview: 'đã gửi yêu cầu theo dõi bạn',
        prefKey: 'follow',
      });
      return { status: 'REQUESTED', requestId: req.id };
    }

    await this.createFollowTx(followerId, targetId);
    this.kafkaService.emit(DOMAIN_TOPICS.SOCIAL_EVENTS, {
      eventType: 'user.followed',
      followerId,
      targetId,
    });
    this.realtimeNotify?.notify({
      recipientId: targetId,
      actorId: followerId,
      type: 'FOLLOW',
      entityId: followerId,
      preview: 'đã bắt đầu theo dõi bạn',
      prefKey: 'follow',
    });
    return { status: 'FOLLOWING' };
  }

  async unfollow(followerId: string, targetId: string) {
    await this.removeFollowPairTx(followerId, targetId);
    return { status: 'UNFOLLOWED' };
  }

  async removeFollower(userId: string, followerId: string) {
    await this.removeFollowPairTx(followerId, userId);
    return { status: 'REMOVED' };
  }

  async listFollowers(targetId: string, viewerId?: string | null) {
    if (viewerId && (await this.checkBlockedBetween(viewerId, targetId))) {
      return [];
    }
    if (!(await this.canViewPrivateSocialList(targetId, viewerId))) {
      return [];
    }
    const rows = await this.followRepo.find({
      where: { followingId: targetId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return this.hydrateUserRows(
      rows.map((r) => r.followerId),
      viewerId
    );
  }

  async listFollowing(targetId: string, viewerId?: string | null) {
    if (viewerId && (await this.checkBlockedBetween(viewerId, targetId))) {
      return [];
    }
    if (!(await this.canViewPrivateSocialList(targetId, viewerId))) {
      return [];
    }
    const rows = await this.followRepo.find({
      where: { followerId: targetId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return this.hydrateUserRows(
      rows.map((r) => r.followingId),
      viewerId
    );
  }

  private async canViewPrivateSocialList(
    targetId: string,
    viewerId?: string | null
  ): Promise<boolean> {
    if (viewerId && viewerId === targetId) return true;
    const target = await this.profileRepo.findOne({
      where: { userId: targetId },
      select: ['isPrivate'],
    });
    if (!target?.isPrivate) return true;
    if (!viewerId) return false;
    const following = await this.followRepo.findOne({
      where: { followerId: viewerId, followingId: targetId },
      select: ['followerId'],
    });
    return Boolean(following);
  }

  async listFollowRequests(userId: string) {
    const reqs = await this.requestRepo.find({
      where: { targetId: userId, status: FollowRequestStatus.PENDING },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    if (reqs.length === 0) return [];
    const profiles = await this.profileRepo.find({
      where: { userId: In(reqs.map((r) => r.requesterId)) },
    });
    const map = new Map(profiles.map((p) => [p.userId, p]));
    return reqs.map((r) => {
      const p = map.get(r.requesterId);
      return {
        id: r.id,
        requesterId: r.requesterId,
        username: p?.username ?? 'user',
        displayName: p?.displayName ?? 'Thành viên',
        avatarUrl: p?.avatarUrl ?? null,
        createdAt: r.createdAt.toISOString(),
      };
    });
  }

  async respondFollowRequest(
    userId: string,
    requestId: string,
    action: 'accept' | 'reject'
  ) {
    const req = await this.requestRepo.findOne({ where: { id: requestId } });
    if (!req) throw new NotFoundException('Follow request not found');
    if (req.targetId !== userId) {
      throw new ForbiddenException('Not allowed to respond to this request');
    }
    if (action === 'reject') {
      req.status = FollowRequestStatus.REJECTED;
      await this.requestRepo.save(req);
      return { status: 'REJECTED' };
    }
    req.status = FollowRequestStatus.ACCEPTED;
    await this.requestRepo.save(req);
    await this.createFollowTx(req.requesterId, req.targetId);
    return { status: 'ACCEPTED' };
  }

  async block(blockerId: string, targetId: string) {
    if (blockerId === targetId) {
      throw new BadRequestException('Cannot block yourself');
    }
    await this.dataSource.transaction(async (manager) => {
      const exists = await manager.findOne(UserBlock, {
        where: { blockerId, blockedId: targetId },
      });
      if (!exists) {
        await manager.save(
          UserBlock,
          manager.create(UserBlock, { blockerId, blockedId: targetId })
        );
      }
      const delA = await manager.delete(UserFollow, {
        followerId: blockerId,
        followingId: targetId,
      });
      if (delA.affected) {
        await manager.query(
          `UPDATE "social"."user_profiles" SET "following_count" = GREATEST(0, "following_count" - 1) WHERE "user_id" = $1`,
          [blockerId]
        );
        await manager.query(
          `UPDATE "social"."user_profiles" SET "followers_count" = GREATEST(0, "followers_count" - 1) WHERE "user_id" = $1`,
          [targetId]
        );
      }
      const delB = await manager.delete(UserFollow, {
        followerId: targetId,
        followingId: blockerId,
      });
      if (delB.affected) {
        await manager.query(
          `UPDATE "social"."user_profiles" SET "following_count" = GREATEST(0, "following_count" - 1) WHERE "user_id" = $1`,
          [targetId]
        );
        await manager.query(
          `UPDATE "social"."user_profiles" SET "followers_count" = GREATEST(0, "followers_count" - 1) WHERE "user_id" = $1`,
          [blockerId]
        );
      }
      await manager.delete(FollowRequest, [
        { requesterId: blockerId, targetId },
        { requesterId: targetId, targetId: blockerId },
      ]);
    });
    await this.redisService.addBlockedUser(blockerId, targetId);
    this.kafkaService.emit(DOMAIN_TOPICS.SOCIAL_EVENTS, {
      eventType: 'user.blocked',
      blockerId,
      blockedId: targetId,
    });
    return { status: 'BLOCKED' };
  }

  async unblock(blockerId: string, targetId: string) {
    await this.blockRepo.delete({ blockerId, blockedId: targetId });
    await this.redisService.removeBlockedUser(blockerId, targetId);
    return { status: 'UNBLOCKED' };
  }

  async listBlocks(userId: string) {
    const rows = await this.blockRepo.find({
      where: { blockerId: userId },
      order: { createdAt: 'DESC' },
    });
    return this.hydrateUserRows(rows.map((r) => r.blockedId));
  }

  async mute(muterId: string, targetId: string) {
    if (muterId === targetId) {
      throw new BadRequestException('Cannot mute yourself');
    }
    const existing = await this.muteRepo.findOne({
      where: { muterId, mutedId: targetId },
    });
    if (!existing) {
      await this.muteRepo.save(this.muteRepo.create({ muterId, mutedId: targetId }));
    }
    return { status: 'MUTED' };
  }

  async unmute(muterId: string, targetId: string) {
    await this.muteRepo.delete({ muterId, mutedId: targetId });
    return { status: 'UNMUTED' };
  }

  async listMutes(userId: string) {
    const rows = await this.muteRepo.find({
      where: { muterId: userId },
      order: { createdAt: 'DESC' },
    });
    return this.hydrateUserRows(rows.map((r) => r.mutedId));
  }

  async getSuggestions(viewerId: string, limit = 10) {
    const [followingIds, { allExcludedIds }] = await Promise.all([
      this.getFollowingIds(viewerId),
      this.getExcludedUserIds(viewerId),
    ]);
    const skip = Array.from(new Set([viewerId, ...followingIds, ...allExcludedIds]));
    const rows = await this.profileRepo.find({
      where: { userId: Not(In(skip)), isPrivate: false },
      order: { followersCount: 'DESC' },
      take: Math.min(20, Math.max(1, limit)),
    });
    return rows.map((p) => ({
      userId: p.userId,
      username: p.username,
      displayName: p.displayName,
      avatarUrl: p.avatarUrl ?? null,
      bio: p.bio,
      isFollowing: false,
    }));
  }

  private async createFollowTx(followerId: string, targetId: string) {
    await this.dataSource.transaction(async (manager) => {
      const inserted = await manager.query(
        `INSERT INTO "social"."user_follows" ("follower_id", "following_id")
         VALUES ($1, $2)
         ON CONFLICT DO NOTHING
         RETURNING "follower_id"`,
        [followerId, targetId]
      );
      if (!Array.isArray(inserted) || inserted.length === 0) return;
      await manager.increment(UserProfile, { userId: followerId }, 'followingCount', 1);
      await manager.increment(UserProfile, { userId: targetId }, 'followersCount', 1);
    });
  }

  private async removeFollowPairTx(followerId: string, targetId: string) {
    await this.dataSource.transaction(async (manager) => {
      const res = await manager.delete(UserFollow, {
        followerId,
        followingId: targetId,
      });
      if (res.affected) {
        await manager.query(
          `UPDATE "social"."user_profiles" SET "following_count" = GREATEST(0, "following_count" - 1) WHERE "user_id" = $1`,
          [followerId]
        );
        await manager.query(
          `UPDATE "social"."user_profiles" SET "followers_count" = GREATEST(0, "followers_count" - 1) WHERE "user_id" = $1`,
          [targetId]
        );
      }
    });
  }

  private async hydrateUserRows(userIds: string[], viewerId?: string | null) {
    if (userIds.length === 0) return [];
    const profiles = await this.profileRepo.find({
      where: { userId: In(userIds) },
    });
    let viewerFollowing = new Set<string>();
    if (viewerId) {
      const f = await this.followRepo.find({
        where: { followerId: viewerId, followingId: In(userIds) },
      });
      viewerFollowing = new Set(f.map((x) => x.followingId));
    }
    const map = new Map(profiles.map((p) => [p.userId, p]));
    return userIds
      .map((id) => map.get(id))
      .filter((p): p is UserProfile => Boolean(p))
      .map((p) => ({
        userId: p.userId,
        username: p.username,
        displayName: p.displayName,
        avatarUrl: p.avatarUrl ?? null,
        bio: p.bio,
        isFollowing: viewerFollowing.has(p.userId),
      }));
  }
}
