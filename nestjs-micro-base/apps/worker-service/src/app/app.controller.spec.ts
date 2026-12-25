import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';

describe('WorkerService AppController', () => {
  let controller: AppController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
    }).compile();
    controller = module.get<AppController>(AppController);
  });

  it('reports ok health status', () => {
    expect(controller.getHealth().service).toBe('worker-service');
    expect(controller.getHealth().status).toBe('ok');
  });
});
