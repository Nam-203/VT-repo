import { describe, expect, it } from 'vitest';
import {
  loginSchema,
  onboardingSchema,
  registerSchema,
} from '../auth.schema';
import { adminSystemSettingsSchema } from '../social.schema';

describe('validation schemas', () => {
  it('validates loginSchema', () => {
    expect(
      loginSchema.safeParse({ identifier: 'ban@example.com', password: 'password123' }).success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ identifier: 'a', password: '123' }).success
    ).toBe(false);
  });

  it('rejects mismatched comfirmPassword in registerSchema', () => {
    const res = registerSchema.safeParse({
      name: 'Minh Nguyễn',
      email: 'minh@example.com',
      password: 'Password123',
      comfirmPassword: 'Password456',
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.flatten().fieldErrors.comfirmPassword).toBeTruthy();
    }
  });

  it('enforces username regex in onboardingSchema', () => {
    expect(
      onboardingSchema.safeParse({
        username: 'minh_dev',
        displayName: 'Minh',
        bio: '',
        interests: ['Công nghệ'],
      }).success
    ).toBe(true);

    expect(
      onboardingSchema.safeParse({
        username: 'Invalid Name!',
        displayName: 'Minh',
        bio: '',
        interests: [],
      }).success
    ).toBe(false);
  });

  it('rejects reelMaxDuration <= reelMinDuration in adminSystemSettingsSchema', () => {
    const res = adminSystemSettingsSchema.safeParse({
      postMaxLength: 500,
      postMaxImages: 4,
      reelMinDuration: 30,
      reelMaxDuration: 20,
      reelMaxSizeMb: 150,
      chatMaxGroup: 50,
      callMaxGroup: 8,
      aiProvider: 'gemini',
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.flatten().fieldErrors.reelMaxDuration).toBeTruthy();
    }
  });
});
