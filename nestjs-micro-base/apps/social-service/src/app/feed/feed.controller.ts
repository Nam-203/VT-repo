import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { FEED_PATTERNS } from '@libs/contracts';
import { AllRpcExceptionsFilter } from '@libs/common';
import { FeedService } from './feed.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class FeedController {
  constructor(private readonly feedService: FeedService) {}

  @MessagePattern(FEED_PATTERNS.FOLLOWING)
  following(
    @Payload() p: { viewerId: string; cursor?: string; limit?: number }
  ) {
    return this.feedService.getFollowingFeed(p.viewerId, p.cursor, p.limit);
  }

  @MessagePattern(FEED_PATTERNS.FOR_YOU)
  forYou(
    @Payload() p: { viewerId?: string | null; cursor?: string; limit?: number }
  ) {
    return this.feedService.getForYouFeed(p?.viewerId, p?.cursor, p?.limit);
  }

  @MessagePattern(FEED_PATTERNS.COMMUNITIES)
  communities(
    @Payload() p: { viewerId?: string | null; cursor?: string; limit?: number }
  ) {
    return this.feedService.getCommunitiesFeed(
      p?.viewerId,
      p?.cursor,
      p?.limit
    );
  }

  @MessagePattern(FEED_PATTERNS.BY_HASHTAG)
  byHashtag(
    @Payload()
    p: { tag: string; viewerId?: string | null; cursor?: string; limit?: number }
  ) {
    return this.feedService.getHashtagFeed(p.tag, p.viewerId, p.cursor, p.limit);
  }
}
