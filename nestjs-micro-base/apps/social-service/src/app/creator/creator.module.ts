import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PostsModule } from '../posts/posts.module';
import { PostDraft } from './post-draft.entity';
import { CreatorController } from './creator.controller';
import { CreatorService } from './creator.service';

@Module({
  imports: [TypeOrmModule.forFeature([PostDraft]), PostsModule],
  controllers: [CreatorController],
  providers: [CreatorService],
})
export class CreatorModule {}
