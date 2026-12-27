import {
  Injectable,
  Inject,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { Observable } from 'rxjs';

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaService.name);
  private destroyed = false;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private connected = false;

  constructor(
    @Inject('KAFKA_SERVICE') private readonly kafkaClient: ClientKafka
  ) {}

  onModuleInit(): void {
    this.connectWithRetry(2000);
  }

  private connectWithRetry(delayMs: number): void {
    if (this.destroyed || this.connected) return;
    this.kafkaClient
      .connect()
      .then(() => {
        if (this.destroyed) return;
        this.connected = true;
        this.logger.log('Kafka client connected');
      })
      .catch((err: unknown) => {
        if (this.destroyed) return;
        const msg = err instanceof Error ? err.message : 'Unknown error';
        this.logger.warn(
          `Kafka unavailable at startup (${msg}); retrying in ${Math.round(delayMs / 1000)}s`
        );
        const nextDelay = Math.min(delayMs * 2, 30_000);
        this.retryTimer = setTimeout(() => this.connectWithRetry(nextDelay), delayMs);
        this.retryTimer.unref?.();
      });
  }

  emit(topic: string, value: Record<string, unknown>): Observable<unknown> {
    try {
      this.logger.debug(`[Kafka Emit] Topic: ${topic}`);
      const observable = this.kafkaClient.emit(topic, value);
      observable.subscribe({
        error: (err) => this.logger.error(`[Kafka Emit Send Error] ${topic}`, err),
      });
      return observable;
    } catch (err: unknown) {
      this.logger.error(`[Kafka Emit Error] ${topic}`, err);
      throw new Error(
        `Kafka emit failed: ${
          err instanceof Error ? err.message : 'Unknown error'
        }`
      );
    }
  }

  send(topic: string, value: Record<string, unknown>) {
    try {
      this.logger.debug(`[Kafka Send] Topic: ${topic}`);
      return this.kafkaClient.send(topic, value);
    } catch (err: unknown) {
      this.logger.error(`[Kafka Send Error] ${topic}`, err);
      throw new Error(
        `Kafka send failed: ${
          err instanceof Error ? err.message : 'Unknown error'
        }`
      );
    }
  }

  async onModuleDestroy() {
    this.destroyed = true;
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = undefined;
    }
    if (this.connected) {
      await this.kafkaClient.close().catch(() => undefined);
    }
  }
}
