import { BadRequestException, ConflictException } from '@nestjs/common';
import { DataSource, Repository } from 'typeorm';
import { UserProfile } from '../profiles/user-profile.entity';
import { Post } from '../posts/post.entity';
import { PostsHydratorService } from '../posts/posts-hydrator.service';
import {
  Community,
  CommunityMember,
  CommunityMemberStatus,
  CommunityRole,
} from './community.entities';
import { CommunitiesService } from './communities.service';

describe('CommunitiesService', () => {
  const createService = () => {
    const communityRepo = {
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    } as unknown as Repository<Community>;
    const memberRepo = {
      findOne: jest.fn(),
      find: jest.fn().mockResolvedValue([]),
    } as unknown as Repository<CommunityMember>;
    const profileRepo = {
      find: jest.fn().mockResolvedValue([]),
    } as unknown as Repository<UserProfile>;
    const postRepo = {
      find: jest.fn().mockResolvedValue([]),
    } as unknown as Repository<Post>;
    const dataSource = {
      transaction: jest.fn(async (cb) =>
        cb({
          create: (_e: unknown, v: unknown) => v,
          save: async (_e: unknown, v: Record<string, unknown>) => ({
            id: 'c1',
            createdAt: new Date(),
            ...v,
          }),
          increment: jest.fn(),
          delete: jest.fn(),
          query: jest.fn(),
        })
      ),
      query: jest.fn(),
    } as unknown as DataSource;
    const hydrator = {
      hydratePosts: jest.fn().mockResolvedValue([]),
    } as unknown as PostsHydratorService;

    return {
      service: new CommunitiesService(
        communityRepo,
        memberRepo,
        profileRepo,
        postRepo,
        dataSource,
        hydrator
      ),
      communityRepo,
      memberRepo,
    };
  };

  it('rejects duplicate community slug', async () => {
    const { service, communityRepo } = createService();
    (communityRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'existing',
      slug: 'cong-nghe',
    });
    await expect(
      service.create({
        ownerId: 'u1',
        name: 'Công nghệ',
        slug: 'cong-nghe',
      })
    ).rejects.toThrow(ConflictException);
  });

  it('prevents owner from leaving their own community', async () => {
    const { service, communityRepo, memberRepo } = createService();
    (communityRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'c1',
      slug: 'lap-trinh',
    });
    (memberRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'm1',
      role: CommunityRole.OWNER,
      status: CommunityMemberStatus.ACTIVE,
    });
    await expect(service.leave('lap-trinh', 'u1')).rejects.toThrow(
      BadRequestException
    );
  });

  it('sets PENDING status when joining a private community', async () => {
    const { service, communityRepo, memberRepo } = createService();
    (communityRepo.findOne as jest.Mock).mockResolvedValue({
      id: 'c2',
      slug: 'nhom-kin',
      isPrivate: true,
    });
    (memberRepo.findOne as jest.Mock).mockResolvedValue(null);
    const res = await service.join('nhom-kin', 'u2');
    expect(res).toEqual({
      status: CommunityMemberStatus.PENDING,
      isJoined: false,
    });
  });
});
