import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ClientService } from '@libs/common';

describe('AppController', () => {
  let app: TestingModule;

  beforeAll(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        {
          provide: ClientService,
          useValue: {
            authClient: {
              send: jest.fn(),
            },
            projectClient: {
              send: jest.fn(),
            },
            billingClient: {
              send: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    app = module;
  });

  it('should return health report', async () => {
    const mockService = app.get(AppService);
    jest.spyOn(mockService, 'checkHealth').mockResolvedValue({
      status: 'ok',
      service: 'api-gateway',
      uptimeSeconds: 1,
      timestamp: '',
      dependencies: [],
    });
    const actual = await app.get(AppController).getHealth();
    expect(actual.status).toBe('ok');
  });

  it('should set HTTP 503 when health status is degraded', async () => {
    const mockService = app.get(AppService);
    jest.spyOn(mockService, 'checkHealth').mockResolvedValue({
      status: 'degraded',
      service: 'api-gateway',
      uptimeSeconds: 1,
      timestamp: '',
      dependencies: [],
    });
    const statusMock = jest.fn();
    const actual = await app.get(AppController).getHealth({
      status: statusMock,
    } as never);
    expect(actual.status).toBe('degraded');
    expect(statusMock).toHaveBeenCalledWith(503);
  });

  it('should be defined', () => {
    expect(app).toBeDefined();
  });
});
