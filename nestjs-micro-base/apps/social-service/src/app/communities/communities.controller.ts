import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { COMMUNITY_PATTERNS } from '@libs/contracts';
import { CommunitiesService } from './communities.service';

@Controller()
export class CommunitiesController {
  constructor(private readonly communitiesService: CommunitiesService) {}

  @MessagePattern(COMMUNITY_PATTERNS.LIST)
  list(
    @Payload()
    p: { viewerId?: string | null; tab?: 'discover' | 'joined'; q?: string; limit?: number }
  ) {
    return this.communitiesService.list(p ?? {});
  }

  @MessagePattern(COMMUNITY_PATTERNS.CREATE)
  create(
    @Payload()
    p: {
      ownerId: string;
      name: string;
      slug: string;
      description?: string;
      rules?: string;
      isPrivate?: boolean;
    }
  ) {
    return this.communitiesService.create(p);
  }

  @MessagePattern(COMMUNITY_PATTERNS.GET_BY_SLUG)
  getBySlug(@Payload() p: { slug: string; viewerId?: string | null }) {
    return this.communitiesService.getBySlug(p.slug, p.viewerId);
  }

  @MessagePattern(COMMUNITY_PATTERNS.JOIN)
  join(@Payload() p: { slug: string; userId: string }) {
    return this.communitiesService.join(p.slug, p.userId);
  }

  @MessagePattern(COMMUNITY_PATTERNS.LEAVE)
  leave(@Payload() p: { slug: string; userId: string }) {
    return this.communitiesService.leave(p.slug, p.userId);
  }

  @MessagePattern(COMMUNITY_PATTERNS.MEMBERS_LIST)
  listMembers(@Payload() p: { slug: string; viewerId?: string | null }) {
    return this.communitiesService.listMembers(p.slug, p.viewerId);
  }

  @MessagePattern(COMMUNITY_PATTERNS.POSTS_LIST)
  listPosts(@Payload() p: { slug: string; viewerId?: string | null }) {
    return this.communitiesService.listPosts(p.slug, p.viewerId);
  }

  @MessagePattern(COMMUNITY_PATTERNS.PENDING_LIST)
  listPending(@Payload() p: { slug: string; actorId: string }) {
    return this.communitiesService.listPendingMembers(p.slug, p.actorId);
  }

  @MessagePattern(COMMUNITY_PATTERNS.MEMBER_REVIEW)
  reviewMember(
    @Payload()
    p: { slug: string; actorId: string; targetUserId: string; action: 'approve' | 'reject' }
  ) {
    return this.communitiesService.reviewPendingMember(
      p.slug,
      p.actorId,
      p.targetUserId,
      p.action
    );
  }

  @MessagePattern(COMMUNITY_PATTERNS.MEMBER_ROLE)
  updateRole(
    @Payload()
    p: { slug: string; actorId: string; targetUserId: string; role: 'MODERATOR' | 'MEMBER' }
  ) {
    return this.communitiesService.updateMemberRole(
      p.slug,
      p.actorId,
      p.targetUserId,
      p.role
    );
  }

  @MessagePattern(COMMUNITY_PATTERNS.MEMBER_BAN)
  setBan(
    @Payload()
    p: { slug: string; actorId: string; targetUserId: string; ban: boolean }
  ) {
    return this.communitiesService.setMemberBan(
      p.slug,
      p.actorId,
      p.targetUserId,
      p.ban
    );
  }
}
