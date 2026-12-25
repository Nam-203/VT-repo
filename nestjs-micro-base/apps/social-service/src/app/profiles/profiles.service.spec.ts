import { ConflictException } from '@nestjs/common';
import { DmPrivacy } from '@libs/contracts';
import { ProfilesService } from './profiles.service';

describe('ProfilesService', () => {
  const profileRepo = {
    findOne: jest.fn(),
    create: jest.fn((data) => data),
    save: jest.fn(async (data) => data),
  };
  const settingsRepo = {
    findOne: jest.fn(),
    create: jest.fn((data) => data),
    save: jest.fn(async (data) => data),
  };

  let service: ProfilesService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ProfilesService(profileRepo as never, settingsRepo as never);
  });

  it('creates a sanitized profile and default settings when missing', async () => {
    profileRepo.findOne.mockResolvedValue(null);
    settingsRepo.findOne.mockResolvedValue(null);

    const result = await service.ensureProfile({
      userId: '11111111-1111-4111-8111-111111111111',
      name: 'Minh Nguyễn',
      email: 'minh@example.com',
    });

    expect(result.profile.username).toBe('minh_nguyen');
    expect(result.settings.dmPrivacy).toBe(DmPrivacy.EVERYONE);
    expect(profileRepo.save).toHaveBeenCalledTimes(1);
    expect(settingsRepo.save).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when updating to a username owned by another user', async () => {
    profileRepo.findOne
      .mockResolvedValueOnce({
        userId: 'u-1',
        username: 'user_one',
        displayName: 'One',
        isPrivate: false,
      })
      .mockResolvedValueOnce({ userId: 'u-2', username: 'taken_name' });
    settingsRepo.findOne.mockResolvedValue({
      userId: 'u-1',
      dmPrivacy: DmPrivacy.EVERYONE,
      language: 'vi',
    });

    await expect(
      service.updateMe({ userId: 'u-1', username: 'taken_name' })
    ).rejects.toThrow(ConflictException);
  });

  it('updates privacy settings and returns merged state', async () => {
    profileRepo.findOne.mockResolvedValue({
      userId: 'u-1',
      username: 'minh_dev',
      isPrivate: false,
    });
    settingsRepo.findOne.mockResolvedValue({
      userId: 'u-1',
      dmPrivacy: DmPrivacy.EVERYONE,
      language: 'vi',
    });

    const updated = await service.updateSettings({
      userId: 'u-1',
      isPrivate: true,
      dmPrivacy: DmPrivacy.FOLLOWING,
    });

    expect(updated).toEqual({
      isPrivate: true,
      dmPrivacy: DmPrivacy.FOLLOWING,
      language: 'vi',
    });
  });
});
