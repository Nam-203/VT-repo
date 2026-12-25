import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PostsService } from './posts.service';

describe('PostsService', () => {
  const postRepo = { findOne: jest.fn(), softDelete: jest.fn(), save: jest.fn() };
  const dummyRepo = { findOne: jest.fn(), find: jest.fn().mockResolvedValue([]), delete: jest.fn(), create: jest.fn((d) => d), save: jest.fn() };
  const dataSource = { transaction: jest.fn() };
  const settingsService = { getPublic: jest.fn().mockResolvedValue({ 'post.max_length': 500, 'post.max_images': 4 }) };
  const graphService = { checkBlockedBetween: jest.fn().mockResolvedValue(false) };
  const hydrator = { hydratePosts: jest.fn(async (items) => items) };

  let service: PostsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PostsService(
      postRepo as never,
      dummyRepo as never,
      dummyRepo as never,
      dummyRepo as never,
      dummyRepo as never,
      dummyRepo as never,
      dataSource as never,
      settingsService as never,
      graphService as never,
      hydrator as never
    );
  });

  it('enforces post.max_length from SettingsService dynamically', async () => {
    await expect(
      service.createPost({ authorId: 'u-1', content: 'a'.repeat(501) })
    ).rejects.toThrow(BadRequestException);
  });

  it('forbids deleting another user post', async () => {
    postRepo.findOne.mockResolvedValue({ id: 'p-1', authorId: 'owner-1' });
    await expect(service.deletePost('p-1', 'other-2')).rejects.toThrow(ForbiddenException);
  });

  it('forbids viewing a post when 2-way block exists', async () => {
    postRepo.findOne.mockResolvedValue({ id: 'p-1', authorId: 'owner-1' });
    graphService.checkBlockedBetween.mockResolvedValue(true);
    await expect(service.getPostById('p-1', 'viewer-2')).rejects.toThrow(ForbiddenException);
  });
});
