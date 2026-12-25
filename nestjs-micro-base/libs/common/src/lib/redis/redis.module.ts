import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';
import { RedisClientFactory } from './redis-client.factory';
import { ConfigurationModule } from '../config/config.module';

@Global()
@Module({
  imports: [ConfigurationModule],
  providers: [RedisService, RedisClientFactory],
  exports: ['REDIS_CLIENT', RedisService],
})
export class RedisModule {}
