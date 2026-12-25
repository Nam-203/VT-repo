import { Controller } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { MEDIA_PATTERNS } from '@libs/contracts';
import {
  MediaService,
  RegisterLocalAssetInput,
  RequestUploadUrlInput,
} from './media.service';

@Controller()
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @MessagePattern(MEDIA_PATTERNS.UPLOAD_URL)
  requestUploadUrl(@Payload() payload: RequestUploadUrlInput) {
    return this.mediaService.requestUploadUrl(payload);
  }

  @MessagePattern(MEDIA_PATTERNS.CONFIRM)
  confirmUpload(@Payload() payload: { assetId: string; ownerId: string }) {
    return this.mediaService.confirmUpload(payload.assetId, payload.ownerId);
  }

  @MessagePattern(MEDIA_PATTERNS.REGISTER_LOCAL)
  registerLocalAsset(@Payload() payload: RegisterLocalAssetInput) {
    return this.mediaService.registerLocalAsset(payload);
  }

  @MessagePattern(MEDIA_PATTERNS.GET_ASSET)
  getAsset(@Payload() payload: { assetId: string; requesterId: string }) {
    return this.mediaService.getAsset(payload.assetId, payload.requesterId);
  }
}
