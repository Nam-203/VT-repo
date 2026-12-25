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
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { firstValueFrom } from 'rxjs';
import { ClientService, CurrentUser, OptionalUser, Public } from '@libs/common';
import { COMMUNITY_PATTERNS } from '@libs/contracts';
import type { AuthenticatedUser } from '../passportjs/jwt.types';

@Controller('communities')
@ApiTags('communities')
@ApiBearerAuth()
export class CommunitiesController {
  constructor(private readonly clientService: ClientService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'List communities (discover or joined)' })
  list(
    @Query('tab') tab?: 'discover' | 'joined',
    @Query('q') q?: string,
    @Query('limit') limit?: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.LIST, {
        viewerId: user?.userId ?? null,
        tab: tab === 'joined' ? 'joined' : 'discover',
        q,
        limit: limit ? Number(limit) : 30,
      })
    );
  }

  @Post()
  @ApiOperation({ summary: 'Create a new community' })
  create(
    @CurrentUser('userId') ownerId: string,
    @Body()
    body: {
      name: string;
      slug?: string;
      description?: string;
      rules?: string;
      isPrivate?: boolean;
    }
  ) {
    if (!body?.name?.trim()) {
      throw new BadRequestException('Community name is required');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.CREATE, {
        ownerId,
        name: body.name,
        slug: body.slug ?? body.name,
        description: body.description,
        rules: body.rules,
        isPrivate: body.isPrivate,
      })
    );
  }

  @Public()
  @Get(':slug')
  @ApiOperation({ summary: 'Get community detail by slug' })
  getBySlug(
    @Param('slug') slug: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.GET_BY_SLUG, {
        slug,
        viewerId: user?.userId ?? null,
      })
    );
  }

  @Post(':slug/membership')
  @ApiOperation({ summary: 'Join a community (or request to join private)' })
  join(@Param('slug') slug: string, @CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.JOIN, {
        slug,
        userId,
      })
    );
  }

  @Delete(':slug/membership')
  @ApiOperation({ summary: 'Leave a community' })
  leave(@Param('slug') slug: string, @CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.LEAVE, {
        slug,
        userId,
      })
    );
  }

  @Public()
  @Get(':slug/members')
  @ApiOperation({ summary: 'List active community members' })
  listMembers(
    @Param('slug') slug: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.MEMBERS_LIST, {
        slug,
        viewerId: user?.userId ?? null,
      })
    );
  }

  @Public()
  @Get(':slug/posts')
  @ApiOperation({ summary: 'List posts inside a community' })
  listPosts(
    @Param('slug') slug: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.POSTS_LIST, {
        slug,
        viewerId: user?.userId ?? null,
      })
    );
  }

  @Get(':slug/members/pending')
  @ApiOperation({ summary: 'List pending join requests for a private community' })
  listPendingMembers(
    @Param('slug') slug: string,
    @CurrentUser('userId') actorId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.PENDING_LIST, {
        slug,
        actorId,
      })
    );
  }

  @Post(':slug/members/:userId/review')
  @ApiOperation({ summary: 'Approve or reject a pending community join request' })
  reviewMember(
    @Param('slug') slug: string,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @CurrentUser('userId') actorId: string,
    @Body('action') action: 'approve' | 'reject'
  ) {
    if (action !== 'approve' && action !== 'reject') {
      throw new BadRequestException('action must be approve or reject');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.MEMBER_REVIEW, {
        slug,
        actorId,
        targetUserId,
        action,
      })
    );
  }

  @Patch(':slug/members/:userId/role')
  @ApiOperation({ summary: 'Promote or demote a community member (owner only)' })
  updateMemberRole(
    @Param('slug') slug: string,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @CurrentUser('userId') actorId: string,
    @Body('role') role: 'MODERATOR' | 'MEMBER'
  ) {
    if (role !== 'MODERATOR' && role !== 'MEMBER') {
      throw new BadRequestException('role must be MODERATOR or MEMBER');
    }
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.MEMBER_ROLE, {
        slug,
        actorId,
        targetUserId,
        role,
      })
    );
  }

  @Post(':slug/members/:userId/ban')
  @ApiOperation({ summary: 'Ban or unban a community member (moderator/owner)' })
  setMemberBan(
    @Param('slug') slug: string,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @CurrentUser('userId') actorId: string,
    @Body('ban') ban = true
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(COMMUNITY_PATTERNS.MEMBER_BAN, {
        slug,
        actorId,
        targetUserId,
        ban: Boolean(ban),
      })
    );
  }
}
