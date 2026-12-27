import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import { UserProfile } from '../profiles/user-profile.entity';
import { Post } from '../posts/post.entity';
import { PostsHydratorService } from '../posts/posts-hydrator.service';
import {
  Community,
  CommunityMember,
  CommunityMemberStatus,
  CommunityRole,
} from './community.entities';

const SLUG_REGEX = /^[a-z0-9-]{3,80}$/;

function normalizeSlug(raw: string): string {
  return (raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

@Injectable()
export class CommunitiesService {
  constructor(
    @InjectRepository(Community)
    private readonly communityRepo: Repository<Community>,
    @InjectRepository(CommunityMember)
    private readonly memberRepo: Repository<CommunityMember>,
    @InjectRepository(UserProfile)
    private readonly profileRepo: Repository<UserProfile>,
    @InjectRepository(Post)
    private readonly postRepo: Repository<Post>,
    private readonly dataSource: DataSource,
    private readonly hydrator: PostsHydratorService
  ) {}

  private serialize(
    c: Community,
    membership?: CommunityMember | null
  ) {
    return {
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      rules: c.rules,
      isPrivate: c.isPrivate,
      ownerId: c.ownerId,
      membersCount: c.membersCount,
      postsCount: c.postsCount,
      isJoined: membership?.status === CommunityMemberStatus.ACTIVE,
      memberStatus: membership?.status ?? null,
      memberRole: membership?.role ?? null,
      createdAt: c.createdAt.toISOString(),
    };
  }

  async list(input: {
    viewerId?: string | null;
    tab?: 'discover' | 'joined';
    q?: string;
    limit?: number;
  }) {
    const limit = Math.min(50, Math.max(1, Number(input.limit) || 30));
    const tab = input.tab ?? 'discover';

    if (tab === 'joined') {
      if (!input.viewerId) return [];
      const memberships = await this.memberRepo.find({
        where: { userId: input.viewerId, status: CommunityMemberStatus.ACTIVE },
        relations: ['community'],
        take: limit,
      });
      return memberships.map((m) => this.serialize(m.community, m));
    }

    const qb = this.communityRepo.createQueryBuilder('c');
    if (input.q?.trim()) {
      qb.where('LOWER(c.name) LIKE :q OR LOWER(c.slug) LIKE :q', {
        q: `%${input.q.trim().toLowerCase()}%`,
      });
    }
    qb.orderBy('c.membersCount', 'DESC').addOrderBy('c.createdAt', 'DESC').take(limit);
    const list = await qb.getMany();
    if (list.length === 0) return [];

    let membershipByCommunity = new Map<string, CommunityMember>();
    if (input.viewerId) {
      const memberships = await this.memberRepo.find({
        where: {
          userId: input.viewerId,
          communityId: In(list.map((c) => c.id)),
        },
      });
      membershipByCommunity = new Map(
        memberships.map((m) => [m.communityId, m])
      );
    }

    return list.map((c) =>
      this.serialize(c, membershipByCommunity.get(c.id))
    );
  }

  async create(input: {
    ownerId: string;
    name: string;
    slug: string;
    description?: string;
    rules?: string;
    isPrivate?: boolean;
  }) {
    const name = (input.name ?? '').trim();
    if (name.length < 3 || name.length > 120) {
      throw new BadRequestException('Community name must be 3-120 characters');
    }
    const slug = normalizeSlug(input.slug || name);
    if (!SLUG_REGEX.test(slug)) {
      throw new BadRequestException(
        'Slug must be 3-80 lowercase letters, numbers, or hyphens'
      );
    }

    const existing = await this.communityRepo.findOne({ where: { slug } });
    if (existing) {
      throw new ConflictException(`Community slug "${slug}" already exists`);
    }

    const saved = await this.dataSource.transaction(async (manager) => {
      const community = await manager.save(
        Community,
        manager.create(Community, {
          name,
          slug,
          description: (input.description ?? '').trim().slice(0, 1000),
          rules: (input.rules ?? '').trim().slice(0, 2000),
          isPrivate: Boolean(input.isPrivate),
          ownerId: input.ownerId,
          membersCount: 1,
          postsCount: 0,
        })
      );
      const membership = await manager.save(
        CommunityMember,
        manager.create(CommunityMember, {
          communityId: community.id,
          userId: input.ownerId,
          role: CommunityRole.OWNER,
          status: CommunityMemberStatus.ACTIVE,
        })
      );
      return { community, membership };
    });

    return this.serialize(saved.community, saved.membership);
  }

  async getBySlug(rawSlug: string, viewerId?: string | null) {
    const slug = normalizeSlug(rawSlug);
    const community = await this.communityRepo.findOne({ where: { slug } });
    if (!community) throw new NotFoundException('Community not found');
    const [membership, livePostsCount] = await Promise.all([
      viewerId
        ? this.memberRepo.findOne({
            where: { communityId: community.id, userId: viewerId },
          })
        : Promise.resolve(null),
      this.postRepo.count({ where: { communityId: community.id } }),
    ]);
    return this.serialize(
      { ...community, postsCount: livePostsCount },
      membership
    );
  }

  async join(rawSlug: string, userId: string) {
    const slug = normalizeSlug(rawSlug);
    const community = await this.communityRepo.findOne({ where: { slug } });
    if (!community) throw new NotFoundException('Community not found');

    const existing = await this.memberRepo.findOne({
      where: { communityId: community.id, userId },
    });
    if (existing) {
      if (existing.status === CommunityMemberStatus.BANNED) {
        throw new ForbiddenException('You are banned from this community');
      }
      return { status: existing.status, isJoined: existing.status === CommunityMemberStatus.ACTIVE };
    }

    const nextStatus = community.isPrivate
      ? CommunityMemberStatus.PENDING
      : CommunityMemberStatus.ACTIVE;

    await this.dataSource.transaction(async (manager) => {
      await manager.save(
        CommunityMember,
        manager.create(CommunityMember, {
          communityId: community.id,
          userId,
          role: CommunityRole.MEMBER,
          status: nextStatus,
        })
      );
      if (nextStatus === CommunityMemberStatus.ACTIVE) {
        await manager.increment(
          Community,
          { id: community.id },
          'membersCount',
          1
        );
      }
    });

    return {
      status: nextStatus,
      isJoined: nextStatus === CommunityMemberStatus.ACTIVE,
    };
  }

  async leave(rawSlug: string, userId: string) {
    const slug = normalizeSlug(rawSlug);
    const community = await this.communityRepo.findOne({ where: { slug } });
    if (!community) throw new NotFoundException('Community not found');

    const existing = await this.memberRepo.findOne({
      where: { communityId: community.id, userId },
    });
    if (!existing) return { status: 'LEFT', isJoined: false };

    if (existing.role === CommunityRole.OWNER) {
      throw new BadRequestException(
        'Community owner cannot leave without transferring ownership'
      );
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.delete(CommunityMember, { id: existing.id });
      if (existing.status === CommunityMemberStatus.ACTIVE) {
        await manager.query(
          `UPDATE "social"."communities" SET "members_count" = GREATEST(0, "members_count" - 1) WHERE "id" = $1`,
          [community.id]
        );
      }
    });

    return { status: 'LEFT', isJoined: false };
  }

  async listMembers(rawSlug: string, viewerId?: string | null) {
    const slug = normalizeSlug(rawSlug);
    const community = await this.communityRepo.findOne({ where: { slug } });
    if (!community) throw new NotFoundException('Community not found');

    if (community.isPrivate) {
      const member = viewerId
        ? await this.memberRepo.findOne({
            where: {
              communityId: community.id,
              userId: viewerId,
              status: CommunityMemberStatus.ACTIVE,
            },
          })
        : null;
      if (!member) {
        throw new ForbiddenException('Private community members are hidden');
      }
    }

    const rows = await this.memberRepo.find({
      where: { communityId: community.id, status: CommunityMemberStatus.ACTIVE },
      order: { joinedAt: 'ASC' },
      take: 100,
    });
    if (rows.length === 0) return [];
    const profiles = await this.profileRepo.find({
      where: { userId: In(rows.map((r) => r.userId)) },
    });
    const map = new Map(profiles.map((p) => [p.userId, p]));
    return rows.map((r) => {
      const p = map.get(r.userId);
      return {
        userId: r.userId,
        role: r.role,
        username: p?.username ?? 'member',
        displayName: p?.displayName ?? 'Thành viên',
        avatarUrl: p?.avatarUrl ?? null,
        joinedAt: r.joinedAt.toISOString(),
      };
    });
  }

  async listPosts(rawSlug: string, viewerId?: string | null) {
    const slug = normalizeSlug(rawSlug);
    const community = await this.communityRepo.findOne({ where: { slug } });
    if (!community) throw new NotFoundException('Community not found');

    if (community.isPrivate) {
      const member = viewerId
        ? await this.memberRepo.findOne({
            where: {
              communityId: community.id,
              userId: viewerId,
              status: CommunityMemberStatus.ACTIVE,
            },
          })
        : null;
      if (!member) {
        throw new ForbiddenException('Join this private community to view posts');
      }
    }

    const posts = await this.postRepo.find({
      where: { communityId: community.id },
      order: { createdAt: 'DESC' },
      take: 50,
    });
    return this.hydrator.hydratePosts(posts, viewerId);
  }

  private async assertCommunityModerator(
    communityId: string,
    actorId: string,
    ownerOnly = false
  ): Promise<CommunityMember> {
    const actor = await this.memberRepo.findOne({
      where: {
        communityId,
        userId: actorId,
        status: CommunityMemberStatus.ACTIVE,
      },
    });
    if (!actor) {
      throw new ForbiddenException('You are not an active member of this community');
    }
    if (ownerOnly && actor.role !== CommunityRole.OWNER) {
      throw new ForbiddenException('Only the community owner can perform this action');
    }
    if (
      !ownerOnly &&
      actor.role !== CommunityRole.OWNER &&
      actor.role !== CommunityRole.MODERATOR
    ) {
      throw new ForbiddenException('Moderator or owner role required');
    }
    return actor;
  }

  async listPendingMembers(rawSlug: string, actorId: string) {
    const slug = normalizeSlug(rawSlug);
    const community = await this.communityRepo.findOne({ where: { slug } });
    if (!community) throw new NotFoundException('Community not found');
    await this.assertCommunityModerator(community.id, actorId);

    const rows = await this.memberRepo.find({
      where: { communityId: community.id, status: CommunityMemberStatus.PENDING },
      order: { joinedAt: 'ASC' },
      take: 100,
    });
    if (rows.length === 0) return [];
    const profiles = await this.profileRepo.find({
      where: { userId: In(rows.map((r) => r.userId)) },
    });
    const map = new Map(profiles.map((p) => [p.userId, p]));
    return rows.map((r) => {
      const p = map.get(r.userId);
      return {
        userId: r.userId,
        status: r.status,
        username: p?.username ?? 'member',
        displayName: p?.displayName ?? 'Thành viên',
        avatarUrl: p?.avatarUrl ?? null,
        requestedAt: r.joinedAt.toISOString(),
      };
    });
  }

  async reviewPendingMember(
    rawSlug: string,
    actorId: string,
    targetUserId: string,
    action: 'approve' | 'reject'
  ) {
    const slug = normalizeSlug(rawSlug);
    const community = await this.communityRepo.findOne({ where: { slug } });
    if (!community) throw new NotFoundException('Community not found');
    await this.assertCommunityModerator(community.id, actorId);

    const pending = await this.memberRepo.findOne({
      where: {
        communityId: community.id,
        userId: targetUserId,
        status: CommunityMemberStatus.PENDING,
      },
    });
    if (!pending) throw new NotFoundException('Pending membership request not found');

    if (action === 'reject') {
      await this.memberRepo.delete({ id: pending.id });
      return { status: 'REJECTED' };
    }

    await this.dataSource.transaction(async (manager) => {
      await manager.update(
        CommunityMember,
        { id: pending.id },
        { status: CommunityMemberStatus.ACTIVE }
      );
      await manager.increment(Community, { id: community.id }, 'membersCount', 1);
    });
    return { status: CommunityMemberStatus.ACTIVE };
  }

  async updateMemberRole(
    rawSlug: string,
    actorId: string,
    targetUserId: string,
    role: 'MODERATOR' | 'MEMBER'
  ) {
    const slug = normalizeSlug(rawSlug);
    const community = await this.communityRepo.findOne({ where: { slug } });
    if (!community) throw new NotFoundException('Community not found');
    await this.assertCommunityModerator(community.id, actorId, true);

    const target = await this.memberRepo.findOne({
      where: {
        communityId: community.id,
        userId: targetUserId,
        status: CommunityMemberStatus.ACTIVE,
      },
    });
    if (!target) throw new NotFoundException('Active member not found');
    if (target.role === CommunityRole.OWNER) {
      throw new BadRequestException('Cannot change the role of the community owner');
    }

    target.role =
      role === CommunityRole.MODERATOR
        ? CommunityRole.MODERATOR
        : CommunityRole.MEMBER;
    await this.memberRepo.save(target);
    return { status: 'UPDATED', userId: targetUserId, role: target.role };
  }

  async setMemberBan(
    rawSlug: string,
    actorId: string,
    targetUserId: string,
    ban: boolean
  ) {
    const slug = normalizeSlug(rawSlug);
    const community = await this.communityRepo.findOne({ where: { slug } });
    if (!community) throw new NotFoundException('Community not found');
    const actor = await this.assertCommunityModerator(community.id, actorId);

    const target = await this.memberRepo.findOne({
      where: { communityId: community.id, userId: targetUserId },
    });
    if (!target) throw new NotFoundException('Member not found');
    if (target.role === CommunityRole.OWNER) {
      throw new ForbiddenException('Cannot ban the community owner');
    }
    if (
      actor.role === CommunityRole.MODERATOR &&
      target.role === CommunityRole.MODERATOR
    ) {
      throw new ForbiddenException('Moderators cannot ban other moderators');
    }

    await this.dataSource.transaction(async (manager) => {
      if (ban) {
        const wasActive = target.status === CommunityMemberStatus.ACTIVE;
        await manager.update(
          CommunityMember,
          { id: target.id },
          { status: CommunityMemberStatus.BANNED, role: CommunityRole.MEMBER }
        );
        if (wasActive) {
          await manager.query(
            `UPDATE "social"."communities" SET "members_count" = GREATEST(0, "members_count" - 1) WHERE "id" = $1`,
            [community.id]
          );
        }
      } else if (target.status === CommunityMemberStatus.BANNED) {
        await manager.delete(CommunityMember, { id: target.id });
      }
    });

    return { status: ban ? CommunityMemberStatus.BANNED : 'UNBANNED' };
  }
}
