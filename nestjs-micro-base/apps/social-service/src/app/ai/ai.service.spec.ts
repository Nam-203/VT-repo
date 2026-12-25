import { BadRequestException } from '@nestjs/common';
import { AiService } from './ai.service';

describe('AiService', () => {
  const configService = { get: jest.fn().mockReturnValue(undefined) };
  const postRepo = { findOne: jest.fn(), find: jest.fn().mockResolvedValue([]) };
  const graphService = { checkBlockedBetween: jest.fn().mockResolvedValue(false) };

  const service = new AiService(
    configService as never,
    postRepo as never,
    graphService as never
  );

  it('rejects empty text input', async () => {
    await expect(
      service.assist({ userId: 'u-1', mode: 'rewrite', text: '   ' })
    ).rejects.toThrow(BadRequestException);
  });

  it('returns local fallback hashtags without calling external network', async () => {
    const res = await service.assist({
      userId: 'u-1',
      mode: 'hashtags',
      text: 'Hôm nay mình xây dựng mạng xã hội công nghệ lập trình bằng NestJS',
    });
    expect(res.provider).toBe('local-fallback');
    expect(res.hashtags?.length).toBeGreaterThan(0);
  });
});
