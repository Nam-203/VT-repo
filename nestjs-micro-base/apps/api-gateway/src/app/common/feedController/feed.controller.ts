import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser, OptionalUser, Public } from '@libs/common';
import { FEED_PATTERNS } from '@libs/contracts';
import type { AuthenticatedUser } from '../passportjs/jwt.types';

@Controller('feed')
@ApiTags('feed')
@ApiBearerAuth()
export class FeedController {
  constructor(private readonly clientService: ClientService) {}

  @Get('following')
  @ApiOperation({ summary: 'Chronological Following feed (cursor paginated)' })
  following(
    @CurrentUser('userId') viewerId: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(FEED_PATTERNS.FOLLOWING, {
        viewerId,
        cursor,
        limit: limit ? Number(limit) : 20,
      })
    );
  }

  @Public()
  @Get('for-you')
  @ApiOperation({ summary: 'Ranked For You feed (cursor paginated)' })
  forYou(
    @OptionalUser() user?: AuthenticatedUser,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(FEED_PATTERNS.FOR_YOU, {
        viewerId: user?.userId ?? null,
        cursor,
        limit: limit ? Number(limit) : 20,
      })
    );
  }

  @Public()
  @Get('communities')
  @ApiOperation({ summary: 'Communities feed (cursor paginated)' })
  communities(
    @OptionalUser() user?: AuthenticatedUser,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(FEED_PATTERNS.COMMUNITIES, {
        viewerId: user?.userId ?? null,
        cursor,
        limit: limit ? Number(limit) : 20,
      })
    );
  }

  @Public()
  @Get('hashtag/:tag')
  @ApiOperation({ summary: 'Public posts for a hashtag' })
  byHashtag(
    @Param('tag') tag: string,
    @OptionalUser() user?: AuthenticatedUser,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(FEED_PATTERNS.BY_HASHTAG, {
        tag,
        viewerId: user?.userId ?? null,
        cursor,
        limit: limit ? Number(limit) : 20,
      })
    );
  }
}
