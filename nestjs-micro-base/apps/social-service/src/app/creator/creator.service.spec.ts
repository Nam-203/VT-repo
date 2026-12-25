import { ForbiddenException } from '@nestjs/common';
import { CreatorService } from './creator.service';

describe('CreatorService', () => {
  const draftRepo = {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
    create: jest.fn((d) => d),
    save: jest.fn(async (d) => ({ ...d, id: 'd-1', updatedAt: new Date() })),
    delete: jest.fn(),
  };
  const postsService = { createPost: jest.fn() };
  const dataSource = { query: jest.fn() };

  let service: CreatorService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CreatorService(
      draftRepo as never,
      postsService as never,
      dataSource as never
    );
  });

  it('sets status to SCHEDULED when scheduledAt is provided', async () => {
    const saved = await service.saveDraft({
      authorId: 'u-1',
      content: 'Scheduled hello',
      scheduledAt: '2027-01-01T10:00:00.000Z',
    });
    expect(saved.status).toBe('SCHEDULED');
  });

  it('forbids deleting another user draft', async () => {
    draftRepo.findOne.mockResolvedValue({ id: 'd-1', authorId: 'owner-1' });
    await expect(service.deleteDraft('d-1', 'other-2')).rejects.toThrow(
      ForbiddenException
    );
  });
});
