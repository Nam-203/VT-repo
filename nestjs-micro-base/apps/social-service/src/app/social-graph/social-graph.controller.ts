import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { SOCIAL_PATTERNS } from '@libs/contracts';
import { AllRpcExceptionsFilter } from '@libs/common';
import { SocialGraphService } from './social-graph.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class SocialGraphController {
  constructor(private readonly graphService: SocialGraphService) {}

  @MessagePattern(SOCIAL_PATTERNS.FOLLOW)
  follow(@Payload() p: { followerId: string; targetId: string }) {
    return this.graphService.follow(p.followerId, p.targetId);
  }

  @MessagePattern(SOCIAL_PATTERNS.UNFOLLOW)
  unfollow(@Payload() p: { followerId: string; targetId: string }) {
    return this.graphService.unfollow(p.followerId, p.targetId);
  }

  @MessagePattern(SOCIAL_PATTERNS.REMOVE_FOLLOWER)
  removeFollower(@Payload() p: { userId: string; followerId: string }) {
    return this.graphService.removeFollower(p.userId, p.followerId);
  }

  @MessagePattern(SOCIAL_PATTERNS.FOLLOWERS_LIST)
  listFollowers(@Payload() p: { targetId: string; viewerId?: string | null }) {
    return this.graphService.listFollowers(p.targetId, p.viewerId);
  }

  @MessagePattern(SOCIAL_PATTERNS.FOLLOWING_LIST)
  listFollowing(@Payload() p: { targetId: string; viewerId?: string | null }) {
    return this.graphService.listFollowing(p.targetId, p.viewerId);
  }

  @MessagePattern(SOCIAL_PATTERNS.FOLLOW_REQUESTS_LIST)
  listFollowRequests(@Payload() p: { userId: string }) {
    return this.graphService.listFollowRequests(p.userId);
  }

  @MessagePattern(SOCIAL_PATTERNS.FOLLOW_REQUEST_ACCEPT)
  acceptFollowRequest(@Payload() p: { userId: string; requestId: string }) {
    return this.graphService.respondFollowRequest(p.userId, p.requestId, 'accept');
  }

  @MessagePattern(SOCIAL_PATTERNS.FOLLOW_REQUEST_REJECT)
  rejectFollowRequest(@Payload() p: { userId: string; requestId: string }) {
    return this.graphService.respondFollowRequest(p.userId, p.requestId, 'reject');
  }

  @MessagePattern(SOCIAL_PATTERNS.BLOCK)
  block(@Payload() p: { blockerId: string; targetId: string }) {
    return this.graphService.block(p.blockerId, p.targetId);
  }

  @MessagePattern(SOCIAL_PATTERNS.UNBLOCK)
  unblock(@Payload() p: { blockerId: string; targetId: string }) {
    return this.graphService.unblock(p.blockerId, p.targetId);
  }

  @MessagePattern(SOCIAL_PATTERNS.BLOCKS_LIST)
  listBlocks(@Payload() p: { userId: string }) {
    return this.graphService.listBlocks(p.userId);
  }

  @MessagePattern(SOCIAL_PATTERNS.MUTE)
  mute(@Payload() p: { muterId: string; targetId: string }) {
    return this.graphService.mute(p.muterId, p.targetId);
  }

  @MessagePattern(SOCIAL_PATTERNS.UNMUTE)
  unmute(@Payload() p: { muterId: string; targetId: string }) {
    return this.graphService.unmute(p.muterId, p.targetId);
  }

  @MessagePattern(SOCIAL_PATTERNS.MUTES_LIST)
  listMutes(@Payload() p: { userId: string }) {
    return this.graphService.listMutes(p.userId);
  }

  @MessagePattern(SOCIAL_PATTERNS.SUGGESTIONS)
  suggestions(@Payload() p: { viewerId: string; limit?: number }) {
    return this.graphService.getSuggestions(p.viewerId, p.limit);
  }

  @MessagePattern(SOCIAL_PATTERNS.CHECK_BLOCKED)
  checkBlocked(@Payload() p: { userA: string; userB: string }) {
    return this.graphService.checkBlockedBetween(p.userA, p.userB);
  }
}
