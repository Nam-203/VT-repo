import {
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
import {
  AUTH_EXTRA_PATTERNS,
  DmPrivacy,
  POST_PATTERNS,
  SOCIAL_PATTERNS,
} from '@libs/contracts';
import type { AuthenticatedUser } from '../passportjs/jwt.types';

@Controller('users')
@ApiTags('profiles')
@ApiBearerAuth()
export class UsersController {
  constructor(private readonly clientService: ClientService) {}

  // ─── Static routes MUST stay above @Get(':username') ───────────────────────

  @Get('me')
  @ApiOperation({ summary: 'Get authenticated user profile and settings' })
  async getMe(@CurrentUser() user: AuthenticatedUser) {
    const [profile, security] = await Promise.all([
      firstValueFrom(
        this.clientService.socialClient.send<Record<string, unknown>>(
          SOCIAL_PATTERNS.PROFILE_GET_ME,
          { userId: user.userId, email: user.email, name: user.username }
        )
      ),
      firstValueFrom(
        this.clientService.authClient.send<{
          isTwoFactorEnabled?: boolean;
          twoFactorType?: string | null;
        }>(AUTH_EXTRA_PATTERNS.SECURITY_STATUS, { userId: user.userId })
      ).catch(() => ({ isTwoFactorEnabled: false, twoFactorType: null })),
    ]);
    return {
      ...profile,
      id: user.userId,
      email: user.email,
      isAdmin: user.isAdmin,
      roles: user.roles,
      isTwoFactorEnabled: Boolean(security?.isTwoFactorEnabled),
      twoFactorType: security?.twoFactorType ?? null,
    };
  }

  @Patch('me')
  @ApiOperation({ summary: 'Update authenticated user profile' })
  updateMe(
    @CurrentUser('userId') userId: string,
    @Body()
    body: {
      username?: string;
      displayName?: string;
      bio?: string;
      website?: string;
      location?: string;
      avatarUrl?: string | null;
      coverUrl?: string | null;
      interests?: string[];
    }
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.PROFILE_UPDATE_ME, {
        userId,
        ...body,
      })
    );
  }

  @Patch('me/settings')
  @ApiOperation({ summary: 'Update privacy and language settings' })
  updateSettings(
    @CurrentUser('userId') userId: string,
    @Body() body: { isPrivate?: boolean; dmPrivacy?: DmPrivacy; language?: string }
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(
        SOCIAL_PATTERNS.PROFILE_UPDATE_SETTINGS,
        { userId, ...body }
      )
    );
  }

  @Get('suggestions')
  @ApiOperation({ summary: 'Suggested accounts to follow' })
  suggestions(
    @CurrentUser('userId') viewerId: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.SUGGESTIONS, {
        viewerId,
        limit: limit ? Number(limit) : 10,
      })
    );
  }

  @Get('me/follow-requests')
  @ApiOperation({ summary: 'List pending incoming follow requests' })
  listFollowRequests(@CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.FOLLOW_REQUESTS_LIST, {
        userId,
      })
    );
  }

  @Post('me/follow-requests/:id/accept')
  @ApiOperation({ summary: 'Accept a follow request' })
  acceptFollowRequest(
    @CurrentUser('userId') userId: string,
    @Param('id', ParseUUIDPipe) requestId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.FOLLOW_REQUEST_ACCEPT, {
        userId,
        requestId,
      })
    );
  }

  @Post('me/follow-requests/:id/reject')
  @ApiOperation({ summary: 'Reject a follow request' })
  rejectFollowRequest(
    @CurrentUser('userId') userId: string,
    @Param('id', ParseUUIDPipe) requestId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.FOLLOW_REQUEST_REJECT, {
        userId,
        requestId,
      })
    );
  }

  @Get('me/blocks')
  @ApiOperation({ summary: 'List blocked users' })
  listBlocks(@CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.BLOCKS_LIST, {
        userId,
      })
    );
  }

  @Get('me/mutes')
  @ApiOperation({ summary: 'List muted users' })
  listMutes(@CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.MUTES_LIST, {
        userId,
      })
    );
  }

  @Delete('me/followers/:id')
  @ApiOperation({ summary: 'Remove a follower' })
  removeFollower(
    @CurrentUser('userId') userId: string,
    @Param('id', ParseUUIDPipe) followerId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.REMOVE_FOLLOWER, {
        userId,
        followerId,
      })
    );
  }

  // ─── Social Graph Actions by User ID ───────────────────────────────────────

  @Post(':id/follow')
  follow(
    @CurrentUser('userId') followerId: string,
    @Param('id', ParseUUIDPipe) targetId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.FOLLOW, {
        followerId,
        targetId,
      })
    );
  }

  @Delete(':id/follow')
  unfollow(
    @CurrentUser('userId') followerId: string,
    @Param('id', ParseUUIDPipe) targetId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.UNFOLLOW, {
        followerId,
        targetId,
      })
    );
  }

  @Post(':id/block')
  block(
    @CurrentUser('userId') blockerId: string,
    @Param('id', ParseUUIDPipe) targetId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.BLOCK, {
        blockerId,
        targetId,
      })
    );
  }

  @Delete(':id/block')
  unblock(
    @CurrentUser('userId') blockerId: string,
    @Param('id', ParseUUIDPipe) targetId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.UNBLOCK, {
        blockerId,
        targetId,
      })
    );
  }

  @Post(':id/mute')
  mute(
    @CurrentUser('userId') muterId: string,
    @Param('id', ParseUUIDPipe) targetId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.MUTE, {
        muterId,
        targetId,
      })
    );
  }

  @Delete(':id/mute')
  unmute(
    @CurrentUser('userId') muterId: string,
    @Param('id', ParseUUIDPipe) targetId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.UNMUTE, {
        muterId,
        targetId,
      })
    );
  }

  @Get(':id/followers')
  listFollowers(
    @Param('id', ParseUUIDPipe) targetId: string,
    @CurrentUser('userId') viewerId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.FOLLOWERS_LIST, {
        targetId,
        viewerId,
      })
    );
  }

  @Get(':id/following')
  listFollowing(
    @Param('id', ParseUUIDPipe) targetId: string,
    @CurrentUser('userId') viewerId: string
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(SOCIAL_PATTERNS.FOLLOWING_LIST, {
        targetId,
        viewerId,
      })
    );
  }

  @Public()
  @Get(':username/posts')
  getUserPosts(
    @Param('username') username: string,
    @Query('tab') tab?: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(POST_PATTERNS.BY_USER, {
        username,
        viewerId: user?.userId ?? null,
        tab: tab ?? 'posts',
      })
    );
  }

  @Public()
  @Get(':username')
  @ApiOperation({ summary: 'Get public profile by @username' })
  getByUsername(
    @Param('username') username: string,
    @OptionalUser() user?: AuthenticatedUser
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(
        SOCIAL_PATTERNS.PROFILE_GET_BY_USERNAME,
        { username, viewerId: user?.userId ?? null }
      )
    );
  }
}
