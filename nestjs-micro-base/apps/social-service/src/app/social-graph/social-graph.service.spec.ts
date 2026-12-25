import { ForbiddenException } from '@nestjs/common';
import { SocialGraphService } from './social-graph.service';

describe('SocialGraphService', () => {
  const followRepo = { findOne: jest.fn(), find: jest.fn().mockResolvedValue([]) };
  const requestRepo = {
    findOne: jest.fn(),
    create: jest.fn((d) => d),
    save: jest.fn(async (d) => ({ id: 'req-1', ...d })),
  };
  const blockRepo = { findOne: jest.fn(), find: jest.fn().mockResolvedValue([]), delete: jest.fn() };
  const muteRepo = { findOne: jest.fn(), find: jest.fn().mockResolvedValue([]), create: jest.fn((d) => d), save: jest.fn(), delete: jest.fn() };
  const profileRepo = { findOne: jest.fn(), find: jest.fn().mockResolvedValue([]) };
  const txManager = {
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn((_e, d) => d),
    save: jest.fn().mockResolvedValue({}),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
    increment: jest.fn().mockResolvedValue({}),
    decrement: jest.fn().mockResolvedValue({}),
    query: jest.fn().mockResolvedValue([]),
  };
  const dataSource = { transaction: jest.fn(async (cb) => cb(txManager)) };
  const redisService = {
    addBlockedUser: jest.fn().mockResolvedValue(undefined),
    removeBlockedUser: jest.fn().mockResolvedValue(undefined),
    isBlockedBetweenCached: jest.fn().mockResolvedValue(false),
  };
  const kafkaService = { emit: jest.fn() };

  let service: SocialGraphService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SocialGraphService(
      followRepo as never,
      requestRepo as never,
      blockRepo as never,
      muteRepo as never,
      profileRepo as never,
      dataSource as never,
      redisService as never,
      kafkaService as never
    );
  });

  it('rejects follow when a 2-way block exists', async () => {
    blockRepo.findOne.mockResolvedValue({ blockerId: 'u-2', blockedId: 'u-1' });
    await expect(service.follow('u-1', 'u-2')).rejects.toThrow(ForbiddenException);
  });

  it('creates a pending follow request for private profiles', async () => {
    blockRepo.findOne.mockResolvedValue(null);
    profileRepo.findOne.mockResolvedValue({ userId: 'u-2', isPrivate: true });
    followRepo.findOne.mockResolvedValue(null);
    requestRepo.findOne.mockResolvedValue(null);

    const res = await service.follow('u-1', 'u-2');
    expect(res).toEqual({ status: 'REQUESTED', requestId: 'req-1' });
    expect(kafkaService.emit).toHaveBeenCalled();
  });

  it('blocks user bidirectionally, removes follows in both directions, and caches in Redis', async () => {
    await service.block('u-1', 'u-2');
    expect(dataSource.transaction).toHaveBeenCalled();
    expect(redisService.addBlockedUser).toHaveBeenCalledWith('u-1', 'u-2');
    expect(kafkaService.emit).toHaveBeenCalledWith(
      'social.events',
      expect.objectContaining({ eventType: 'user.blocked', blockerId: 'u-1', blockedId: 'u-2' })
    );
  });

  it('returns true immediately from Redis block cache hit without querying Postgres', async () => {
    redisService.isBlockedBetweenCached.mockResolvedValueOnce(true);
    const blocked = await service.checkBlockedBetween('u-1', 'u-2');
    expect(blocked).toBe(true);
    expect(blockRepo.findOne).not.toHaveBeenCalled();
  });

  it('backfills Redis block cache when Postgres finds a block after a cache miss', async () => {
    redisService.isBlockedBetweenCached.mockResolvedValueOnce(false);
    blockRepo.findOne.mockResolvedValueOnce({ blockerId: 'u-2', blockedId: 'u-1' });
    const blocked = await service.checkBlockedBetween('u-1', 'u-2');
    expect(blocked).toBe(true);
    expect(redisService.addBlockedUser).toHaveBeenCalledWith('u-2', 'u-1');
  });
});
