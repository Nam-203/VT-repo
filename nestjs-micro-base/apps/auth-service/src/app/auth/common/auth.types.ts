import { ETwoFactorType } from '@libs/common';
import { ATTEMPT_SCOPE } from './auth.constants';

export type AttemptScope = (typeof ATTEMPT_SCOPE)[keyof typeof ATTEMPT_SCOPE];

export interface TwoFactorChallengeResult {
  requires2fa: true;
  challengeId: string;
  twoFactorType: ETwoFactorType;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

