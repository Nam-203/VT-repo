import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser, OptionalUser, Public } from '@libs/common';
import { REEL_PATTERNS } from '@libs/contracts';
import type { AuthenticatedUser } from '../passportjs/jwt.types';

@Controller('reels')
@ApiTags('reels')
@ApiBearerAuth()
export class ReelsController {
  constructor(private readonly clientService: ClientService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List vertical short-form Reels feed' })
  list(
    @OptionalUser() user?: AuthenticatedUser,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
    @Query('authorUsername') authorUsername?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(REEL_PATTERNS.LIST, {
        viewerId: user?.userId ?? null,
        cursor,
        limit: limit ? Number(limit) : 12,
        authorUsername: authorUsername?.trim() || undefined,
      })
    );
  }

  @Post()
  @ApiOperation({ summary: 'Create a Reel from an uploaded READY video asset' })
  create(
    @CurrentUser('userId') authorId: string,
    @Body()
    body: {
      mediaAssetId: string;
      caption?: string;
      durationSeconds?: number;
    }
  ) {
    if (!body?.mediaAssetId) {
      throw new BadRequestException('mediaAssetId is required');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(REEL_PATTERNS.CREATE, {
        authorId,
        mediaAssetId: body.mediaAssetId,
        caption: body.caption,
        durationSeconds: body.durationSeconds,
      })
    );
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(REEL_PATTERNS.DELETE, { id, userId })
    );
  }

  @Post(':id/like')
  like(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(REEL_PATTERNS.LIKE, { id, userId })
    );
  }

  @Delete(':id/like')
  unlike(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(REEL_PATTERNS.UNLIKE, { id, userId })
    );
  }

  @Post(':id/bookmark')
  bookmark(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(REEL_PATTERNS.BOOKMARK, { id, userId })
    );
  }

  @Delete(':id/bookmark')
  unbookmark(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(REEL_PATTERNS.UNBOOKMARK, { id, userId })
    );
  }

  @Public()
  @Get(':id/comments')
  listComments(@Param('id', ParseUUIDPipe) id: string) {
    return firstValueFrom(
      this.clientService.socialClient.send(REEL_PATTERNS.COMMENTS_LIST, { id })
    );
  }

  @Post(':id/comments')
  createComment(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') authorId: string,
    @Body('content') content: string
  ) {
    if (!content?.trim()) {
      throw new BadRequestException('Comment content is required');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(REEL_PATTERNS.COMMENTS_CREATE, {
        id,
        authorId,
        content,
      })
    );
  }

  @Public()
  @Post(':id/view')
  recordView(
    @Param('id', ParseUUIDPipe) id: string,
    @OptionalUser() user?: AuthenticatedUser,
    @Ip() ip?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(REEL_PATTERNS.VIEW, {
        id,
        viewerKey: user?.userId ?? ip ?? 'anon',
      })
    );
  }
}
