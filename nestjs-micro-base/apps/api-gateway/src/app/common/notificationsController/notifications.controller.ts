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
import { ClientService, CurrentUser } from '@libs/common';
import {
  NOTIFICATION_PATTERNS,
  PUSH_PATTERNS,
  SOCIAL_PATTERNS,
} from '@libs/contracts';

@Controller('notifications')
@ApiTags('notifications')
@ApiBearerAuth()
export class NotificationsController {
  constructor(private readonly clientService: ClientService) {}

  @Get()
  @ApiOperation({ summary: 'List notifications for current user' })
  list(
    @CurrentUser('userId') userId: string,
    @Query('filter') filter?: string,
    @Query('limit') limit?: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(NOTIFICATION_PATTERNS.LIST, {
        userId,
        filter: filter ?? 'all',
        limit: limit ? Number(limit) : 30,
      })
    );
  }

  @Get('unread-count')
  @ApiOperation({ summary: 'Get unread notification count' })
  getUnreadCount(@CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(
        NOTIFICATION_PATTERNS.UNREAD_COUNT,
        { userId }
      )
    );
  }

  @Post('read-all')
  @ApiOperation({ summary: 'Mark all notifications as read' })
  markAllRead(@CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(
        NOTIFICATION_PATTERNS.MARK_ALL_READ,
        { userId }
      )
    );
  }

  @Get('preferences')
  @ApiOperation({ summary: 'Get notification preferences for current user' })
  getPreferences(@CurrentUser('userId') userId: string) {
    return firstValueFrom(
      this.clientService.socialClient.send(
        SOCIAL_PATTERNS.NOTIFICATION_PREFS_GET,
        { userId }
      )
    );
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'Update notification preferences for current user' })
  updatePreferences(
    @CurrentUser('userId') userId: string,
    @Body() patch: Record<string, boolean>
  ) {
    return firstValueFrom(
      this.clientService.socialClient.send(
        SOCIAL_PATTERNS.NOTIFICATION_PREFS_UPDATE,
        { userId, patch }
      )
    );
  }

  @Post('push/subscribe')
  @ApiOperation({ summary: 'Register a PWA Web Push subscription' })
  subscribePush(
    @CurrentUser('userId') userId: string,
    @Body()
    body: {
      endpoint: string;
      p256dh: string;
      auth: string;
    }
  ) {
    if (!body?.endpoint || !body?.p256dh || !body?.auth) {
      throw new BadRequestException('endpoint, p256dh, and auth are required');
    }
    return firstValueFrom(
      this.clientService.realtimeClient.send(PUSH_PATTERNS.SUBSCRIBE, {
        userId,
        ...body,
      })
    );
  }

  @Delete('push/subscribe')
  @ApiOperation({ summary: 'Remove a PWA Web Push subscription' })
  unsubscribePush(
    @CurrentUser('userId') userId: string,
    @Body('endpoint') endpoint: string
  ) {
    if (!endpoint) {
      throw new BadRequestException('endpoint is required');
    }
    return firstValueFrom(
      this.clientService.realtimeClient.send(PUSH_PATTERNS.UNSUBSCRIBE, {
        userId,
        endpoint,
      })
    );
  }

  @Post(':id/read')
  @ApiOperation({ summary: 'Mark a single notification as read' })
  markRead(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('userId') userId: string
  ) {
    return firstValueFrom(
      this.clientService.realtimeClient.send(NOTIFICATION_PATTERNS.MARK_READ, {
        id,
        userId,
      })
    );
  }
}
