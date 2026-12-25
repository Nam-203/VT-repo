import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';

describe('SocialService AppController', () => {
  let controller: AppController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
    }).compile();
    controller = module.get<AppController>(AppController);
  });

  it('reports ok health status', () => {
    expect(controller.getHealth().service).toBe('social-service');
    expect(controller.rpcHealth().status).toBe('ok');
  });
});
