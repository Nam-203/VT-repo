import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { DmPrivacy, SOCIAL_PATTERNS } from '@libs/contracts';
import { AllRpcExceptionsFilter } from '@libs/common';
import { ProfilesService } from './profiles.service';
import type { NotificationPreferencesMap } from './user-settings.entity';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @MessagePattern(SOCIAL_PATTERNS.PROFILE_ENSURE_EXISTS)
  ensureProfile(
    @Payload() payload: { userId: string; email?: string; name?: string }
  ) {
    return this.profilesService.ensureProfile(payload);
  }

  @MessagePattern(SOCIAL_PATTERNS.PROFILE_GET_ME)
  getMe(@Payload() payload: { userId: string; email?: string; name?: string }) {
    return this.profilesService.getMe(payload);
  }

  @MessagePattern(SOCIAL_PATTERNS.PROFILE_UPDATE_ME)
  updateMe(
    @Payload()
    payload: {
      userId: string;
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
    return this.profilesService.updateMe(payload);
  }

  @MessagePattern(SOCIAL_PATTERNS.PROFILE_UPDATE_SETTINGS)
  updateSettings(
    @Payload()
    payload: {
      userId: string;
      isPrivate?: boolean;
      dmPrivacy?: DmPrivacy;
      language?: string;
    }
  ) {
    return this.profilesService.updateSettings(payload);
  }

  @MessagePattern(SOCIAL_PATTERNS.PROFILE_GET_BY_USERNAME)
  getByUsername(
    @Payload() payload: { username: string; viewerId?: string | null }
  ) {
    return this.profilesService.getByUsername(
      payload.username,
      payload.viewerId
    );
  }

  @MessagePattern(SOCIAL_PATTERNS.NOTIFICATION_PREFS_GET)
  getNotificationPreferences(@Payload() payload: { userId: string }) {
    return this.profilesService.getNotificationPreferences(payload.userId);
  }

  @MessagePattern(SOCIAL_PATTERNS.NOTIFICATION_PREFS_UPDATE)
  updateNotificationPreferences(
    @Payload()
    payload: { userId: string; patch: Partial<NotificationPreferencesMap> }
  ) {
    return this.profilesService.updateNotificationPreferences(
      payload.userId,
      payload.patch ?? {}
    );
  }
}
