import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser, OptionalUser, Public } from '@libs/common';
import { CUSTOM_FEED_PATTERNS } from '@libs/contracts';
import type { AuthenticatedUser } from '../passportjs/jwt.types';

@Controller('custom-feeds')
@ApiTags('custom-feeds')
@ApiBearerAuth()
export class CustomFeedsController {
  constructor(private readonly clientService: ClientService) {}

  @Get()
  @ApiOperation({ summary: 'List custom feeds owned by current user' })
  list(@CurrentUser('userId') ownerId: string) {
    return firstValueFrom(
      this.clientService.socialClient.send(CUSTOM_FEED_PATTERNS.LIST, {
        ownerId,
      })
    );
  }

  @Post()
  @ApiOperation({ summary: 'Create a custom feed filtered by hashtags/communities/authors' })
  create(
    @CurrentUser('userId') ownerId: string,
    @Body()
    body: {
      name: string;
      description?: string;
      hashtags?: string[];
      communityIds?: string[];
      authorIds?: string[];
      isPublic?: boolean;
    }
  ) {
    if (!body?.name?.trim()) {
      throw new BadRequestException('Feed name is required');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(CUSTOM_FEED_PATTERNS.CREATE, {
        ownerId,
        ...body,
      })
    );
  }

  @Delete(':id')
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') ownerId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(CUSTOM_FEED_PATTERNS.DELETE, {
        id,
        ownerId,
      })
    );
  }

  @Public()
  @Get(':id/posts')
  getPosts(
    @Param('id', ParseUUIDPipe) id: string,
    @OptionalUser() user?: AuthenticatedUser,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(CUSTOM_FEED_PATTERNS.POSTS, {
        id,
        viewerId: user?.userId ?? null,
        limit: limit ? Number(limit) : 25,
      })
    );
  }
}
