import { Controller, Get, Logger } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { DEFAULT_SYSTEM_SETTINGS, PUBLIC_SETTING_KEYS, PublicSystemSettings, SOCIAL_PATTERNS } from '@libs/contracts';
import { ClientService, Public } from '@libs/common';

function buildDefaultPublicSettings(): PublicSystemSettings {
  const result: Record<string, unknown> = {};
  for (const key of PUBLIC_SETTING_KEYS) {
    result[key] = DEFAULT_SYSTEM_SETTINGS[key];
  }
  return result as unknown as PublicSystemSettings;
}

@Public()
@Controller('config')
@ApiTags('config')
export class ConfigController {
  private readonly logger = new Logger(ConfigController.name);

  constructor(private readonly clientService: ClientService) {}

  @Get('public')
  @ApiOperation({ summary: 'Get runtime public platform settings' })
  @ApiResponse({ status: 200, description: 'Public system configuration' })
  async getPublicConfig(): Promise<{ message: string; data: PublicSystemSettings }> {
    try {
      const response = await this.clientService.sendWithTimeout<{
        message?: string;
        data?: PublicSystemSettings;
      }>(this.clientService.socialClient, SOCIAL_PATTERNS.SETTINGS_GET_PUBLIC, {}, 1500);
      if (response?.data) {
        return { message: 'OK', data: response.data };
      }
    } catch (error) {
      this.logger.warn(
        `social-service unavailable for public config, using defaults: ${
          error instanceof Error ? error.message : 'unknown'
        }`
      );
    }
    return { message: 'OK', data: buildDefaultPublicSettings() };
  }
}
