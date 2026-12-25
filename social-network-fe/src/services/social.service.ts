export * from './social/types';
export * from './social/reels.service';
export * from './social/advanced.service';
import { profileService } from './social/profile.service';
import { postService } from './social/post.service';
import { chatService } from './social/chat.service';
import { reelsService } from './social/reels.service';
import { advancedService } from './social/advanced.service';

export const socialService = {
  ...profileService,
  ...postService,
  ...chatService,
  ...reelsService,
  ...advancedService,
};
