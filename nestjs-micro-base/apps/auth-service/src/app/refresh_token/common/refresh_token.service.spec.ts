import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { RefreshToken } from '@libs/common';
import { RefreshTokenService } from './refresh_token.service';

describe('RefreshTokenService', () => {
  let service: RefreshTokenService;
  let mockRefreshTokenRepo: { delete: jest.Mock };

  beforeEach(async () => {
    mockRefreshTokenRepo = {
      delete: jest.fn().mockResolvedValue({ affected: 2 }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RefreshTokenService,
        {
          provide: getRepositoryToken(RefreshToken),
          useValue: mockRefreshTokenRepo,
        },
      ],
    }).compile();
    service = module.get<RefreshTokenService>(RefreshTokenService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('deletes expired and stale revoked refresh tokens', async () => {
    const actualDeletedCount = await service.cleanupExpiredAndRevokedTokens();

    expect(mockRefreshTokenRepo.delete).toHaveBeenCalledTimes(1);
    expect(actualDeletedCount).toBe(2);
  });
});
