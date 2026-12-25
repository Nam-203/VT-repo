import { Repository } from 'typeorm';
import { RealtimeEmitterService } from '../gateway/realtime-emitter.service';
import { Notification } from './notification.entity';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  const createService = () => {
    const repo = {
      create: jest.fn((v) => ({ id: 'n1', createdAt: new Date(), ...v })),
      save: jest.fn(async (v) => v),
      count: jest.fn().mockResolvedValue(3),
      update: jest.fn().mockResolvedValue({ affected: 1 }),
    } as unknown as Repository<Notification>;
    const emitter = {
      emitToUser: jest.fn(),
    } as unknown as RealtimeEmitterService;
    const pushRepo = {
      findOne: jest.fn(),
      create: jest.fn((v) => v),
      save: jest.fn(async (v) => v),
      delete: jest.fn(),
    };
    return {
      service: new NotificationsService(repo, pushRepo as never, emitter),
      repo,
      emitter,
    };
  };

  it('persists notification and emits notification:new to recipient room', async () => {
    const { service, emitter } = createService();
    const res = await service.createNotification({
      recipientId: 'user-2',
      actorId: 'user-1',
      actorName: 'Minh',
      type: 'LIKE',
      entityId: 'post-1',
      preview: 'Minh đã thích bài viết của bạn',
    });
    expect(res.id).toBe('n1');
    expect(emitter.emitToUser).toHaveBeenCalledWith(
      'user-2',
      'notification:new',
      expect.objectContaining({ unreadCount: 3 })
    );
  });

  it('scopes markRead updates to recipientId for ownership safety', async () => {
    const { service, repo } = createService();
    await service.markRead('n1', 'owner-1');
    expect(repo.update).toHaveBeenCalledWith(
      { id: 'n1', recipientId: 'owner-1' },
      { isRead: true }
    );
  });
});
