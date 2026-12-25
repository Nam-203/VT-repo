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

  constructor(
    @Inject('KAFKA_SERVICE') private readonly kafkaClient: ClientKafka
  ) {}

  async onModuleInit() {
    await this.kafkaClient.connect();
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
    await this.kafkaClient.close();
  }
}
