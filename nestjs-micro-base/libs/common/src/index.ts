// Types
export * from './lib/types/types';

// Core domain exports
export * from './lib/entities';
export * from './lib/dto';
export * from './lib/enum';

// Kafka
export * from './lib/kafka/kafka.config';
export * from './lib/kafka/kafka.module';
export * from './lib/kafka/kafka.service';
export * from './lib/kafka/kafka.topic';

// Config & Database
export * from './lib/config/config.module';
export * from './lib/config/env.validation';
export * from './lib/config/jwt/jwt.config';
export * from './lib/config/throttler/throttler.config';
export * from './lib/config/throttler/throttler.email.config';
export * from './lib/config/upload/config';
export * from './lib/config/email/email.config';
export * from './lib/config/email/email.service';
export * from './lib/config/email/Template/OTP';
export * from './lib/config/email/Template/TwoFactorSetup';
export * from './lib/config/email/Template/Pasword';
export * from './lib/config/db/database.module';
export * from './lib/config/db/data-source';
export * from './lib/config/db/seed/user.seed';
export * from './lib/config/db/seed/role.seed';
export * from './lib/config/db/seed/permisstion.seed';

// MongoDB & Queues
export * from './lib/config/mongo/mongo.module';
export * from './lib/config/mongo/audit-log.schema';
export * from './lib/config/mongo/audit-log.service';
export * from './lib/config/queue/queue.module';

// Guards
export * from './lib/guards/ownership.guard';
export * from './lib/guards/csrf.guard';

// Decorators
export * from './lib/decorators/index';
export * from './lib/decorators/ownership.decorator';

// Interceptors & Filters
export * from './lib/interceptors/interceptors';
export * from './lib/interceptors/exception-filters';
export * from './lib/interceptors/rpc-exception.filter';

// Constants
export * from './lib/constants/jwt.constants';
export * from './lib/constants/unauthorized-error.constant';

// Utils
export * from './lib/utils/token.helpers';
export * from './lib/utils/token.service';
export * from './lib/utils/secret-crypto.util';
export * from './lib/utils/media-signature.util';
export * from './lib/utils/querybuilder.util';

// Logger
export * from './lib/logger/logger.middleware';
export * from './lib/logger/correlation-id.middleware';
export * from './lib/logger/redact.constants';

// Microservice Client
export * from './lib/microservice-client/microservice-client.service';

// Redis
export * from './lib/redis/redis-client.factory';
export * from './lib/redis/redis.module';
export * from './lib/redis/redis.service';

// Observability
export * from './lib/observability/metrics.module';
export * from './lib/observability/otel-sdk';
