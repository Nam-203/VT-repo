import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { REEL_PATTERNS } from '@libs/contracts';
import { AllRpcExceptionsFilter } from '@libs/common';
import { ReelsService } from './reels.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class ReelsController {
  constructor(private readonly reelsService: ReelsService) {}

  @MessagePattern(REEL_PATTERNS.CREATE)
  create(
    @Payload()
    p: {
      authorId: string;
      mediaAssetId: string;
      caption?: string;
      durationSeconds?: number;
    }
  ) {
    return this.reelsService.createReel(p);
  }

  @MessagePattern(REEL_PATTERNS.LIST)
  list(
    @Payload()
    p: {
      viewerId?: string | null;
      cursor?: string;
      limit?: number;
      authorUsername?: string;
    }
  ) {
    return this.reelsService.listReels(p);
  }

  @MessagePattern(REEL_PATTERNS.DELETE)
  remove(@Payload() p: { id: string; userId: string }) {
    return this.reelsService.deleteReel(p.id, p.userId);
  }

  @MessagePattern(REEL_PATTERNS.LIKE)
  like(@Payload() p: { id: string; userId: string }) {
    return this.reelsService.toggleLike(p.id, p.userId, true);
  }

  @MessagePattern(REEL_PATTERNS.UNLIKE)
  unlike(@Payload() p: { id: string; userId: string }) {
    return this.reelsService.toggleLike(p.id, p.userId, false);
  }

  @MessagePattern(REEL_PATTERNS.BOOKMARK)
  bookmark(@Payload() p: { id: string; userId: string }) {
    return this.reelsService.toggleBookmark(p.id, p.userId, true);
  }

  @MessagePattern(REEL_PATTERNS.UNBOOKMARK)
  unbookmark(@Payload() p: { id: string; userId: string }) {
    return this.reelsService.toggleBookmark(p.id, p.userId, false);
  }

  @MessagePattern(REEL_PATTERNS.COMMENTS_LIST)
  listComments(@Payload() p: { id: string }) {
    return this.reelsService.listComments(p.id);
  }

  @MessagePattern(REEL_PATTERNS.COMMENTS_CREATE)
  createComment(
    @Payload() p: { id: string; authorId: string; content: string }
  ) {
    return this.reelsService.createComment(p.id, p.authorId, p.content);
  }

  @MessagePattern(REEL_PATTERNS.VIEW)
  view(@Payload() p: { id: string; viewerKey?: string }) {
    return this.reelsService.recordView(p.id, p.viewerKey);
  }
}
