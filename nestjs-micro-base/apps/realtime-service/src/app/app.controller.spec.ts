import { Test, TestingModule } from '@nestjs/testing';
import { RedisService } from '@libs/common';
import { RealtimeEmitterService } from './gateway/realtime-emitter.service';
import { AppController } from './app.controller';

describe('RealtimeService AppController', () => {
  let controller: AppController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        { provide: RedisService, useValue: { isUserOnline: jest.fn().mockResolvedValue(false) } },
        { provide: RealtimeEmitterService, useValue: { disconnectUser: jest.fn() } },
      ],
    }).compile();
    controller = module.get<AppController>(AppController);
  });

  it('reports ok health status', () => {
    expect(controller.getHealth().service).toBe('realtime-service');
    expect(controller.rpcHealth().status).toBe('ok');
  });
});
