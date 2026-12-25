import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  DEFAULT_SYSTEM_SETTINGS,
  PUBLIC_SETTING_KEYS,
  PublicSystemSettings,
  SystemSettingKey,
  SystemSettingsMap,
} from '@libs/contracts';
import { AuditLogService } from '@libs/common';
import { SystemSetting } from './system-setting.entity';

export interface UpdateSettingsInput {
  updates: Partial<Record<SystemSettingKey, unknown>>;
  actorId: string;
  actorRole: string;
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class SettingsService {
  private readonly logger = new Logger(SettingsService.name);
  private cachedSettings: SystemSettingsMap | null = null;
  private cacheExpiresAt = 0;

  constructor(
    @InjectRepository(SystemSetting)
    private readonly settingsRepo: Repository<SystemSetting>,
    private readonly auditLogService: AuditLogService
  ) {}

  async getAll(): Promise<SystemSettingsMap> {
    if (this.cachedSettings && Date.now() < this.cacheExpiresAt) {
      return this.cachedSettings;
    }
    const merged: Record<string, unknown> = { ...DEFAULT_SYSTEM_SETTINGS };
    try {
      const rows = await this.settingsRepo.find();
      for (const row of rows) {
        if (row.key in DEFAULT_SYSTEM_SETTINGS) {
          merged[row.key] = row.value;
        }
      }
      this.cachedSettings = merged as unknown as SystemSettingsMap;
      this.cacheExpiresAt = Date.now() + 30_000;
    } catch (error) {
      this.logger.warn(
        `Falling back to DEFAULT_SYSTEM_SETTINGS (table may not be migrated yet): ${
          error instanceof Error ? error.message : 'unknown'
        }`
      );
    }
    return merged as unknown as SystemSettingsMap;
  }

  async getPublic(): Promise<PublicSystemSettings> {
    const all = await this.getAll();
    const result: Record<string, unknown> = {};
    for (const key of PUBLIC_SETTING_KEYS) {
      result[key] = all[key];
    }
    return result as unknown as PublicSystemSettings;
  }

  async updateMany(input: UpdateSettingsInput): Promise<SystemSettingsMap> {
    const before = await this.getAll();
    const validKeys = Object.keys(DEFAULT_SYSTEM_SETTINGS) as SystemSettingKey[];
    const entries = Object.entries(input.updates).filter(([key]) =>
      validKeys.includes(key as SystemSettingKey)
    );

    for (const [key, value] of entries) {
      await this.settingsRepo.upsert(
        {
          key,
          value,
          isPublic: PUBLIC_SETTING_KEYS.includes(key as SystemSettingKey),
          updatedBy: input.actorId,
        },
        ['key']
      );
    }

    this.cachedSettings = null;
    this.cacheExpiresAt = 0;
    const after = await this.getAll();
    await this.auditLogService.record({
      actorId: input.actorId,
      actorRole: input.actorRole,
      action: 'SYSTEM_SETTINGS_UPDATED',
      targetType: 'SYSTEM_SETTING',
      targetId: 'global',
      before: before as unknown as Record<string, unknown>,
      after: after as unknown as Record<string, unknown>,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
    });
    return after;
  }
}
