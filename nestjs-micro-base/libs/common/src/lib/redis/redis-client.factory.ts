import { FactoryProvider, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Redis } from 'ioredis';

const redisClientFactory: FactoryProvider<Redis> = {
  provide: 'REDIS_CLIENT',
  useFactory: async () => {
    const logger = new Logger('RedisClient');

    const redisInstance = new Redis({
      host: process.env.REDIS_HOST,
      port: Number(process.env.REDIS_PORT),
      username: process.env.REDIS_USERNAME,
      password: process.env.REDIS_PASSWORD,
      lazyConnect: true
    });

    redisInstance.on('error', (error) => {
      logger.error(`Redis connection error: ${error.message}`);
    });

    redisInstance.on('connect', () => {
      Logger.debug('Successfully connected to Redis');
    });

    try {
      await redisInstance.connect();
    } catch (error: unknown) {
      logger.error(
        `Failed to connect to Redis: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
      throw error;
    }

    redisInstance.on('close', () => {
      logger.debug('Redis connection closed');
    }); 
    return redisInstance;
  },
  inject: [ConfigService]
};

export { redisClientFactory as RedisClientFactory };
