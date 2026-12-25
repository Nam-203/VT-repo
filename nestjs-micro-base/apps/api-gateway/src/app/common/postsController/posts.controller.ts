import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser, OptionalUser, Public } from '@libs/common';
import { POST_PATTERNS, PostVisibility } from '@libs/contracts';
import type { AuthenticatedUser } from '../passportjs/jwt.types';

@Controller('posts')
@ApiTags('posts')
@ApiBearerAuth()
export class PostsController {
  constructor(private readonly clientService: ClientService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new post or poll' })
  create(
    @CurrentUser('userId') authorId: string,
    @Body()
    body: {
      content: string;
      contentWarning?: string;
      visibility?: PostVisibility;
      pollOptions?: string[];
      mediaIds?: string[];
      communityId?: string;
      media?: Array<{ id: string; url: string; type: 'IMAGE' | 'VIDEO'; alt?: string }>;
    }
  ) {
    const hasMedia = Boolean(body?.mediaIds?.length || body?.media?.length);
    if (!body?.content?.trim() && !hasMedia) {
      throw new BadRequestException('Post content or media is required');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.CREATE, {
        authorId,
        ...body,
        content: body?.content ?? '',
      })
    );
  }

  @Public()
  @Get(':id/replies')
  @ApiOperation({ summary: 'List replies for a post' })
  listReplies(
    @Param('id', ParseUUIDPipe) postId: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.REPLIES, {
        postId,
        viewerId: user?.userId ?? null,
      })
    );
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Get post detail by ID' })
  getById(
    @Param('id', ParseUUIDPipe) id: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.GET_BY_ID, {
        id,
        viewerId: user?.userId ?? null,
      })
    );
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') userId: string,
    @Body('content') content: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.UPDATE, {
        id,
        userId,
        content,
      })
    );
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.DELETE, {
        id,
        userId,
      })
    );
  }

  @Post(':id/like')
  like(
    @Param('id', ParseUUIDPipe) postId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.LIKE, { postId, userId })
    );
  }

  @Delete(':id/like')
  unlike(
    @Param('id', ParseUUIDPipe) postId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.UNLIKE, { postId, userId })
    );
  }

  @Post(':id/repost')
  repost(
    @Param('id', ParseUUIDPipe) postId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.REPOST, { postId, userId })
    );
  }

  @Delete(':id/repost')
  unrepost(
    @Param('id', ParseUUIDPipe) postId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.UNREPOST, { postId, userId })
    );
  }

  @Post(':id/reply')
  reply(
    @Param('id', ParseUUIDPipe) parentPostId: string,
    @CurrentUser('userId') authorId: string,
    @Body('content') content: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.REPLY, {
        authorId,
        parentPostId,
        content,
      })
    );
  }

  @Post(':id/quote')
  quote(
    @Param('id', ParseUUIDPipe) quotedPostId: string,
    @CurrentUser('userId') authorId: string,
    @Body('content') content: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.QUOTE, {
        authorId,
        quotedPostId,
        content,
      })
    );
  }

  @Post(':id/bookmark')
  bookmark(
    @Param('id', ParseUUIDPipe) postId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.BOOKMARK, {
        postId,
        userId,
      })
    );
  }

  @Delete(':id/bookmark')
  unbookmark(
    @Param('id', ParseUUIDPipe) postId: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.UNBOOKMARK, {
        postId,
        userId,
      })
    );
  }

  @Post(':id/poll/vote')
  votePoll(
    @Param('id', ParseUUIDPipe) postId: string,
    @CurrentUser('userId') userId: string,
    @Body('optionId') optionId: string
  ) {
    if (!optionId) throw new BadRequestException('optionId is required');
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.POLL_VOTE, {
        postId,
        optionId,
        userId,
      })
    );
  }
}
