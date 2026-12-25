import { AccountStatus } from '@libs/common';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  const userRepo = {
    findOne: jest.fn(),
    update: jest.fn().mockResolvedValue({ affected: 1 }),
    count: jest.fn().mockResolvedValue(5),
  };
  const roleRepo = { find: jest.fn().mockResolvedValue([]) };
  const refreshTokenRepo = { count: jest.fn().mockResolvedValue(2) };
  const sessionService = {
    revokeAllUserSessions: jest.fn().mockResolvedValue(undefined),
    listActiveSessions: jest.fn().mockResolvedValue([]),
  };
  const auditLogService = {
    record: jest.fn().mockResolvedValue(undefined),
    list: jest.fn().mockResolvedValue({ items: [] }),
  };

  let service: AdminService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AdminService(
      userRepo as never,
      roleRepo as never,
      refreshTokenRepo as never,
      sessionService as never,
      auditLogService as never
    );
  });

  it('suspends user, revokes all sessions immediately, and records audit log', async () => {
    userRepo.findOne.mockResolvedValue({
      id: 'target-1',
      status: true,
      accountStatus: AccountStatus.ACTIVE,
    });

    await service.suspendUser({
      userId: 'target-1',
      actorId: 'admin-1',
      actorRole: 'SUPER_ADMIN',
      reason: 'Spam violation',
    });

    expect(userRepo.update).toHaveBeenCalledWith(
      'target-1',
      expect.objectContaining({
        status: false,
        accountStatus: AccountStatus.SUSPENDED,
        statusReason: 'Spam violation',
      })
    );
    expect(sessionService.revokeAllUserSessions).toHaveBeenCalledWith('target-1');
    expect(auditLogService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'USER_SUSPENDED',
        targetId: 'target-1',
        actorId: 'admin-1',
      })
    );
  });

  it('bans user, revokes all sessions immediately, and records audit log', async () => {
    userRepo.findOne.mockResolvedValue({
      id: 'target-2',
      status: true,
      accountStatus: AccountStatus.ACTIVE,
    });

    await service.banUser({
      userId: 'target-2',
      actorId: 'admin-1',
      actorRole: 'SUPER_ADMIN',
      reason: 'Severe abuse',
    });

    expect(userRepo.update).toHaveBeenCalledWith(
      'target-2',
      expect.objectContaining({
        status: false,
        accountStatus: AccountStatus.BANNED,
      })
    );
    expect(sessionService.revokeAllUserSessions).toHaveBeenCalledWith('target-2');
    expect(auditLogService.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'USER_BANNED', targetId: 'target-2' })
    );
  });

  it('restores user to ACTIVE and records audit log', async () => {
    userRepo.findOne.mockResolvedValue({
      id: 'target-3',
      status: false,
      accountStatus: AccountStatus.SUSPENDED,
    });

    await service.restoreUser({
      userId: 'target-3',
      actorId: 'admin-1',
      actorRole: 'ADMIN',
      reason: 'Appeal approved',
    });

    expect(userRepo.update).toHaveBeenCalledWith(
      'target-3',
      expect.objectContaining({
        status: true,
        accountStatus: AccountStatus.ACTIVE,
      })
    );
    expect(auditLogService.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'USER_RESTORED', targetId: 'target-3' })
    );
  });
});
