import { DynamicModule, Global, Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { Partitioners } from 'kafkajs';
import { kafkaConfig } from './kafka.config';
import { KafkaService } from './kafka.service';

@Global()
@Module({})
export class KafkaClientModule {
  static register(serviceName: string): DynamicModule {
    return {
      global: true,
      module: KafkaClientModule,
      imports: [
        ClientsModule.register([
          {
            name: 'KAFKA_SERVICE',
            transport: Transport.KAFKA,
            options: {
              producerOnlyMode: true,
              client: {
                clientId: serviceName,
                brokers: kafkaConfig.brokers,
                retry: {
                  initialRetryTime: 500,
                  retries: 10,
                },
              },
              producer: {
                createPartitioner: Partitioners.LegacyPartitioner,
              },
              consumer: {
                groupId: `${serviceName}-group`,
              },
            },
          },
        ]),
      ],
      providers: [KafkaService],
      exports: [ClientsModule, KafkaService],
    };
  }
}
