import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { SOCIAL_PATTERNS } from '@libs/contracts';
import { SettingsService, UpdateSettingsInput } from './settings.service';

@Controller()
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @MessagePattern(SOCIAL_PATTERNS.SETTINGS_GET_PUBLIC)
  async getPublic() {
    const data = await this.settingsService.getPublic();
    return { message: 'OK', data };
  }

  @MessagePattern(SOCIAL_PATTERNS.SETTINGS_GET_ALL)
  async getAll() {
    const data = await this.settingsService.getAll();
    return { message: 'OK', data };
  }

  @MessagePattern(SOCIAL_PATTERNS.SETTINGS_UPDATE)
  async updateMany(@Payload() payload: UpdateSettingsInput) {
    const data = await this.settingsService.updateMany(payload);
    return { message: 'System settings updated', data };
  }
}
