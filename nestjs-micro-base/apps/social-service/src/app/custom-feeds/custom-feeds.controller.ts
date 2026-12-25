import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { CUSTOM_FEED_PATTERNS } from '@libs/contracts';
import { AllRpcExceptionsFilter } from '@libs/common';
import { CustomFeedsService } from './custom-feeds.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class CustomFeedsController {
  constructor(private readonly service: CustomFeedsService) {}

  @MessagePattern(CUSTOM_FEED_PATTERNS.LIST)
  list(@Payload() p: { ownerId: string }) {
    return this.service.list(p.ownerId);
  }

  @MessagePattern(CUSTOM_FEED_PATTERNS.CREATE)
  create(
    @Payload()
    p: {
      ownerId: string;
      name: string;
      description?: string;
      hashtags?: string[];
      communityIds?: string[];
      authorIds?: string[];
      isPublic?: boolean;
    }
  ) {
    return this.service.create(p);
  }

  @MessagePattern(CUSTOM_FEED_PATTERNS.DELETE)
  remove(@Payload() p: { id: string; ownerId: string }) {
    return this.service.remove(p.id, p.ownerId);
  }

  @MessagePattern(CUSTOM_FEED_PATTERNS.POSTS)
  posts(@Payload() p: { id: string; viewerId?: string | null; limit?: number }) {
    return this.service.getFeedPosts(p.id, p.viewerId, p.limit);
  }
}
