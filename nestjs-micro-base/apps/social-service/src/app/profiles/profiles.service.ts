import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { RedisService } from '@libs/common';
import { DmPrivacy } from '@libs/contracts';
import { UserProfile } from './user-profile.entity';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  NotificationPreferencesMap,
  UserSettings,
} from './user-settings.entity';

const USERNAME_REGEX = /^[a-z0-9_]{3,30}$/;

function sanitizeUsernameSeed(raw: string, userId: string): string {
  const cleaned = raw
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
  if (cleaned.length >= 3) return cleaned.slice(0, 22);
  return `user_${userId.replace(/-/g, '').slice(0, 8)}`;
}

@Injectable()
export class ProfilesService {
  constructor(
    @InjectRepository(UserProfile)
    private readonly profileRepo: Repository<UserProfile>,
    @InjectRepository(UserSettings)
    private readonly settingsRepo: Repository<UserSettings>,
    @Optional() private readonly dataSource?: DataSource,
    @Optional() private readonly redisService?: RedisService
  ) {}

  async ensureProfile(input: {
    userId: string;
    email?: string;
    name?: string;
  }): Promise<{ profile: UserProfile; settings: UserSettings }> {
    let profile = await this.profileRepo.findOne({
      where: { userId: input.userId },
    });
    if (!profile) {
      const seedBase = sanitizeUsernameSeed(
        input.name || input.email?.split('@')[0] || 'member',
        input.userId
      );
      let candidate = seedBase;
      const existing = await this.profileRepo.findOne({
        where: { username: candidate },
      });
      if (existing) {
        candidate = `${seedBase.slice(0, 23)}_${input.userId.replace(/-/g, '').slice(0, 6)}`;
      }
      profile = this.profileRepo.create({
        userId: input.userId,
        username: candidate,
        displayName: (input.name || candidate).slice(0, 80),
        bio: '',
        website: '',
        location: '',
        interests: [],
        isPrivate: false,
      });
      profile = await this.profileRepo.save(profile);
    }

    let settings = await this.settingsRepo.findOne({
      where: { userId: input.userId },
    });
    if (!settings) {
      settings = this.settingsRepo.create({
        userId: input.userId,
        dmPrivacy: DmPrivacy.EVERYONE,
        language: 'vi',
        notificationPreferences: { ...DEFAULT_NOTIFICATION_PREFERENCES },
      });
      settings = await this.settingsRepo.save(settings);
    }

    return { profile, settings };
  }

  async getMe(input: { userId: string; email?: string; name?: string }) {
    const { profile, settings } = await this.ensureProfile(input);
    return {
      userId: profile.userId,
      username: profile.username,
      displayName: profile.displayName,
      bio: profile.bio,
      website: profile.website,
      location: profile.location,
      avatarUrl: profile.avatarUrl ?? null,
      coverUrl: profile.coverUrl ?? null,
      interests: profile.interests ?? [],
      isPrivate: profile.isPrivate,
      followersCount: profile.followersCount,
      followingCount: profile.followingCount,
      postsCount: profile.postsCount,
      dmPrivacy: settings.dmPrivacy,
      language: settings.language,
    };
  }

  async updateMe(input: {
    userId: string;
    username?: string;
    displayName?: string;
    bio?: string;
    website?: string;
    location?: string;
    avatarUrl?: string | null;
    coverUrl?: string | null;
    interests?: string[];
  }) {
    const { profile } = await this.ensureProfile({ userId: input.userId });

    if (input.username !== undefined) {
      const normalized = input.username.trim().toLowerCase();
      if (!USERNAME_REGEX.test(normalized)) {
        throw new BadRequestException(
          'Username must be 3-30 lowercase letters, digits, or underscores'
        );
      }
      if (normalized !== profile.username) {
        const conflict = await this.profileRepo.findOne({
          where: { username: normalized },
        });
        if (conflict && conflict.userId !== input.userId) {
          throw new ConflictException('Username is already taken');
        }
        profile.username = normalized;
      }
    }

    if (input.displayName !== undefined) {
      profile.displayName = input.displayName.trim().slice(0, 80);
    }
    if (input.bio !== undefined) profile.bio = input.bio.trim().slice(0, 160);
    if (input.website !== undefined) profile.website = input.website.trim().slice(0, 255);
    if (input.location !== undefined) profile.location = input.location.trim().slice(0, 80);
    if (input.avatarUrl !== undefined) profile.avatarUrl = input.avatarUrl;
    if (input.coverUrl !== undefined) profile.coverUrl = input.coverUrl;
    if (Array.isArray(input.interests)) profile.interests = input.interests.slice(0, 20);

    await this.profileRepo.save(profile);
    return this.getMe({ userId: input.userId });
  }

  async updateSettings(input: {
    userId: string;
    isPrivate?: boolean;
    dmPrivacy?: DmPrivacy;
    language?: string;
  }) {
    const { profile, settings } = await this.ensureProfile({
      userId: input.userId,
    });
    if (typeof input.isPrivate === 'boolean') {
      profile.isPrivate = input.isPrivate;
      await this.profileRepo.save(profile);
    }
    if (input.dmPrivacy && Object.values(DmPrivacy).includes(input.dmPrivacy)) {
      settings.dmPrivacy = input.dmPrivacy;
    }
    if (input.language) {
      settings.language = input.language.slice(0, 10);
    }
    await this.settingsRepo.save(settings);
    return {
      isPrivate: profile.isPrivate,
      dmPrivacy: settings.dmPrivacy,
      language: settings.language,
    };
  }

  async getNotificationPreferences(
    userId: string
  ): Promise<NotificationPreferencesMap> {
    const { settings } = await this.ensureProfile({ userId });
    return {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      ...(settings.notificationPreferences ?? {}),
    };
  }

  async updateNotificationPreferences(
    userId: string,
    patch: Partial<NotificationPreferencesMap>
  ): Promise<NotificationPreferencesMap> {
    const { settings } = await this.ensureProfile({ userId });
    const next: NotificationPreferencesMap = {
      ...DEFAULT_NOTIFICATION_PREFERENCES,
      ...(settings.notificationPreferences ?? {}),
    };
    const keys = Object.keys(DEFAULT_NOTIFICATION_PREFERENCES) as Array<
      keyof NotificationPreferencesMap
    >;
    for (const key of keys) {
      if (typeof patch[key] === 'boolean') {
        next[key] = patch[key] as boolean;
      }
    }
    settings.notificationPreferences = next;
    await this.settingsRepo.save(settings);
    return next;
  }

  async getByUsername(username: string, viewerId?: string | null) {
    const normalized = username.trim().toLowerCase();
    const profile = await this.profileRepo.findOne({
      where: { username: normalized },
    });
    if (!profile) {
      throw new NotFoundException(`Profile @${normalized} not found`);
    }

    let isFollowing = false;
    let isRequested = false;
    let isMuted = false;

    if (viewerId && viewerId !== profile.userId && this.dataSource) {
      if (
        typeof this.redisService?.isBlockedBetweenCached === 'function' &&
        (await this.redisService.isBlockedBetweenCached(viewerId, profile.userId))
      ) {
        throw new ForbiddenException('You cannot view this profile');
      }
      const blocked = await this.dataSource.query(
        `SELECT "blocker_id" AS "blockerId", "blocked_id" AS "blockedId"
         FROM "social"."user_blocks"
         WHERE ("blocker_id" = $1 AND "blocked_id" = $2)
            OR ("blocker_id" = $2 AND "blocked_id" = $1)
         LIMIT 1`,
        [viewerId, profile.userId]
      );
      if (blocked.length > 0) {
        const hit = blocked[0] as { blockerId?: string; blockedId?: string };
        if (hit.blockerId && hit.blockedId) {
          await this.redisService
            ?.addBlockedUser?.(hit.blockerId, hit.blockedId)
            .catch(() => undefined);
        }
        throw new ForbiddenException('You cannot view this profile');
      }

      const [followRows, reqRows, muteRows] = await Promise.all([
        this.dataSource.query(
          `SELECT 1 FROM "social"."user_follows"
           WHERE "follower_id" = $1 AND "following_id" = $2 LIMIT 1`,
          [viewerId, profile.userId]
        ),
        this.dataSource.query(
          `SELECT 1 FROM "social"."follow_requests"
           WHERE "requester_id" = $1 AND "target_id" = $2 AND "status" = 'PENDING' LIMIT 1`,
          [viewerId, profile.userId]
        ),
        this.dataSource.query(
          `SELECT 1 FROM "social"."user_mutes"
           WHERE "muter_id" = $1 AND "muted_id" = $2 LIMIT 1`,
          [viewerId, profile.userId]
        ),
      ]);
      isFollowing = followRows.length > 0;
      isRequested = reqRows.length > 0;
      isMuted = muteRows.length > 0;
    }

    return {
      userId: profile.userId,
      username: profile.username,
      displayName: profile.displayName,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl ?? null,
      coverUrl: profile.coverUrl ?? null,
      isPrivate: profile.isPrivate,
      followersCount: profile.followersCount,
      followingCount: profile.followingCount,
      postsCount: profile.postsCount,
      isFollowing,
      isRequested,
      isMuted,
      isBlocked: false,
    };
  }
}
