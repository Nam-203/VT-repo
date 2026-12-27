import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import {
  ApiResponseInterceptor,
  ClientService,
  ConfigurationModule,
  CorrelationIdMiddleware,
  CsrfGuard,
  jwtConfig,
  LoggerMiddleware,
  MetricsModule,
  RedisModule,
  throttlerConfig,
} from '@libs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthController } from './common/authController/auth.controller';
import { ConfigController } from './common/configController/config.controller';
import { UserController } from './common/userController/user.controller';
import { UsersController } from './common/usersController/users.controller';
import { NotificationsController } from './common/notificationsController/notifications.controller';
import { AdminController } from './common/adminController/admin.controller';
import { PostsController } from './common/postsController/posts.controller';
import { FeedController } from './common/feedController/feed.controller';
import { BookmarksController } from './common/bookmarksController/bookmarks.controller';
import { MediaController } from './common/mediaController/media.controller';
import { SearchController } from './common/searchController/search.controller';
import { MessagesController } from './common/messagesController/messages.controller';
import { CallsController } from './common/callsController/calls.controller';
import { CommunitiesController } from './common/communitiesController/communities.controller';
import { ModerationController } from './common/moderationController/moderation.controller';
import { ReelsController } from './common/reelsController/reels.controller';
import { AiController } from './common/aiController/ai.controller';
import { CreatorController } from './common/creatorController/creator.controller';
import { CustomFeedsController } from './common/customFeedsController/custom-feeds.controller';
import { RoleController } from './common/roleController/role.controller';
import { PermissionController } from './common/permissionController/permission.controller';
import { JwtStrategy } from './common/passportjs/jwt.strategy';
import { JwtAuthGuard } from './common/passportjs/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permission.guard';

@Module({
  imports: [
    ConfigurationModule,
    ThrottlerModule.forRoot(throttlerConfig),
    JwtModule.registerAsync(jwtConfig),
    PassportModule,
    MetricsModule,
    RedisModule,
  ],
  controllers: [
    AppController,
    ConfigController,
    AuthController,
    UserController,
    UsersController,
    NotificationsController,
    AdminController,
    PostsController,
    FeedController,
    BookmarksController,
    MediaController,
    SearchController,
    MessagesController,
    CallsController,
    CommunitiesController,
    ModerationController,
    ReelsController,
    AiController,
    CreatorController,
    CustomFeedsController,
    RoleController,
    PermissionController,
  ],
  providers: [
    AppService,
    ClientService,
    ApiResponseInterceptor,
    JwtStrategy,
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: CsrfGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
  exports: [ClientService],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CorrelationIdMiddleware, LoggerMiddleware).forRoutes('{*path}');
  }
}
