import { DynamicModule, Global, Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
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
              client: {
                clientId: serviceName,
                brokers: kafkaConfig.brokers,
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
