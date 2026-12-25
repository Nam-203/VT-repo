import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { firstValueFrom, timeout } from 'rxjs';
import { RedisService } from '@libs/common';
import { CREATOR_PATTERNS } from '@libs/contracts';

export const SOCIAL_WORKER_CLIENT = 'SOCIAL_WORKER_CLIENT';

@Injectable()
export class ScheduledPostsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ScheduledPostsService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    @Inject(SOCIAL_WORKER_CLIENT) private readonly socialClient: ClientProxy,
    @Optional() private readonly redisService?: RedisService
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.tick();
    }, 30_000);
    this.logger.log('ScheduledPostsService polling every 30s');
  }

  async onModuleDestroy(): Promise<void> {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    await this.socialClient.close().catch(() => undefined);
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      if (this.redisService) {
        const locked = await this.redisService
          .acquireLock('lock:worker:scheduled-posts', 25)
          .catch(() => true);
        if (!locked) return;
      }
      const res = await firstValueFrom(
        this.socialClient
          .send<{ publishedCount: number }>(CREATOR_PATTERNS.PUBLISH_DUE, {})
          .pipe(timeout(5000))
      );
      if (res?.publishedCount > 0) {
        this.logger.log(`Published ${res.publishedCount} scheduled post(s)`);
      }
    } catch {
      // social-service may be restarting; retry on next interval
    } finally {
      this.running = false;
    }
  }
}
