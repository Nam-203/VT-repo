import { Controller, UseFilters } from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { POST_PATTERNS, PostVisibility } from '@libs/contracts';
import { AllRpcExceptionsFilter } from '@libs/common';
import type { PostMediaJson } from './post.entity';
import { PostsService } from './posts.service';

@Controller()
@UseFilters(AllRpcExceptionsFilter)
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @MessagePattern(POST_PATTERNS.CREATE)
  create(
    @Payload()
    p: {
      authorId: string;
      content: string;
      contentWarning?: string;
      visibility?: PostVisibility;
      pollOptions?: string[];
      mediaIds?: string[];
      communityId?: string;
      media?: PostMediaJson[];
    }
  ) {
    return this.postsService.createPost(p);
  }

  @MessagePattern(POST_PATTERNS.GET_BY_ID)
  getById(@Payload() p: { id: string; viewerId?: string | null }) {
    return this.postsService.getPostById(p.id, p.viewerId);
  }

  @MessagePattern(POST_PATTERNS.UPDATE)
  update(@Payload() p: { id: string; userId: string; content: string }) {
    return this.postsService.updatePost(p.id, p.userId, p.content);
  }

  @MessagePattern(POST_PATTERNS.DELETE)
  remove(@Payload() p: { id: string; userId: string }) {
    return this.postsService.deletePost(p.id, p.userId);
  }

  @MessagePattern(POST_PATTERNS.REPLY)
  reply(@Payload() p: { authorId: string; parentPostId: string; content: string }) {
    return this.postsService.createPost(p);
  }

  @MessagePattern(POST_PATTERNS.QUOTE)
  quote(@Payload() p: { authorId: string; quotedPostId: string; content: string }) {
    return this.postsService.createPost(p);
  }

  @MessagePattern(POST_PATTERNS.LIKE)
  like(@Payload() p: { postId: string; userId: string }) {
    return this.postsService.toggleReaction(p.postId, p.userId, 'like', true);
  }

  @MessagePattern(POST_PATTERNS.UNLIKE)
  unlike(@Payload() p: { postId: string; userId: string }) {
    return this.postsService.toggleReaction(p.postId, p.userId, 'like', false);
  }

  @MessagePattern(POST_PATTERNS.REPOST)
  repost(@Payload() p: { postId: string; userId: string }) {
    return this.postsService.toggleReaction(p.postId, p.userId, 'repost', true);
  }

  @MessagePattern(POST_PATTERNS.UNREPOST)
  unrepost(@Payload() p: { postId: string; userId: string }) {
    return this.postsService.toggleReaction(p.postId, p.userId, 'repost', false);
  }

  @MessagePattern(POST_PATTERNS.BOOKMARK)
  bookmark(@Payload() p: { postId: string; userId: string }) {
    return this.postsService.setBookmark(p.postId, p.userId, true);
  }

  @MessagePattern(POST_PATTERNS.UNBOOKMARK)
  unbookmark(@Payload() p: { postId: string; userId: string }) {
    return this.postsService.setBookmark(p.postId, p.userId, false);
  }

  @MessagePattern(POST_PATTERNS.BOOKMARKS_LIST)
  listBookmarks(@Payload() p: { userId: string; type?: string }) {
    return this.postsService.listBookmarks(p.userId, p.type);
  }

  @MessagePattern(POST_PATTERNS.POLL_VOTE)
  votePoll(@Payload() p: { postId: string; optionId: string; userId: string }) {
    return this.postsService.votePoll(p.postId, p.optionId, p.userId);
  }

  @MessagePattern(POST_PATTERNS.BY_USER)
  listUserPosts(
    @Payload() p: { username: string; viewerId?: string | null; tab?: string }
  ) {
    return this.postsService.listUserPosts(p.username, p.viewerId, p.tab);
  }

  @MessagePattern(POST_PATTERNS.REPLIES)
  listReplies(@Payload() p: { postId: string; viewerId?: string | null }) {
    return this.postsService.listReplies(p.postId, p.viewerId);
  }
}
