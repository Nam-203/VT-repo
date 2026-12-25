import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { UserProfile } from '../profiles/user-profile.entity';
import { Post } from './post.entity';
import {
  PollOption,
  PollVote,
  PostBookmark,
  PostLike,
  PostPoll,
  PostRepost,
} from './post-extras.entities';

@Injectable()
export class PostsHydratorService {
  constructor(
    @InjectRepository(UserProfile)
    private readonly profileRepo: Repository<UserProfile>,
    @InjectRepository(Post)
    private readonly postRepo: Repository<Post>,
    @InjectRepository(PostLike)
    private readonly likeRepo: Repository<PostLike>,
    @InjectRepository(PostRepost)
    private readonly repostRepo: Repository<PostRepost>,
    @InjectRepository(PostBookmark)
    private readonly bookmarkRepo: Repository<PostBookmark>,
    @InjectRepository(PostPoll)
    private readonly pollRepo: Repository<PostPoll>,
    @InjectRepository(PollOption)
    private readonly optionRepo: Repository<PollOption>,
    @InjectRepository(PollVote)
    private readonly voteRepo: Repository<PollVote>
  ) {}

  async hydratePosts(posts: Post[], viewerId?: string | null) {
    if (posts.length === 0) return [];
    const postIds = posts.map((p) => p.id);
    const quotedIds = Array.from(
      new Set(posts.map((p) => p.quotedPostId).filter((id): id is string => Boolean(id)))
    );
    const quotedPosts =
      quotedIds.length > 0
        ? await this.postRepo.find({ where: { id: In(quotedIds) } })
        : [];
    const authorIds = Array.from(
      new Set([
        ...posts.map((p) => p.authorId),
        ...quotedPosts.map((q) => q.authorId),
      ])
    );

    const [profiles, polls, likes, reposts, bookmarks] = await Promise.all([
      this.profileRepo.find({ where: { userId: In(authorIds) } }),
      this.pollRepo.find({ where: { postId: In(postIds) } }),
      viewerId
        ? this.likeRepo.find({ where: { postId: In(postIds), userId: viewerId } })
        : Promise.resolve([]),
      viewerId
        ? this.repostRepo.find({ where: { postId: In(postIds), userId: viewerId } })
        : Promise.resolve([]),
      viewerId
        ? this.bookmarkRepo.find({ where: { postId: In(postIds), userId: viewerId } })
        : Promise.resolve([]),
    ]);

    const pollIds = polls.map((p) => p.id);
    const [options, votes] =
      pollIds.length > 0
        ? await Promise.all([
            this.optionRepo.find({
              where: { pollId: In(pollIds) },
              order: { position: 'ASC' },
            }),
            viewerId
              ? this.voteRepo.find({ where: { pollId: In(pollIds), userId: viewerId } })
              : Promise.resolve([]),
          ])
        : [[], []];

    const profileMap = new Map(profiles.map((p) => [p.userId, p]));
    const quotedMap = new Map(quotedPosts.map((q) => [q.id, q]));
    const pollByPost = new Map(polls.map((p) => [p.postId, p]));
    const optionsByPoll = new Map<string, PollOption[]>();
    for (const opt of options) {
      const list = optionsByPoll.get(opt.pollId) ?? [];
      list.push(opt);
      optionsByPoll.set(opt.pollId, list);
    }
    const voteByPoll = new Map(votes.map((v) => [v.pollId, v.optionId]));
    const likedSet = new Set(likes.map((l) => l.postId));
    const repostedSet = new Set(reposts.map((r) => r.postId));
    const bookmarkedSet = new Set(bookmarks.map((b) => b.postId));

    return posts.map((post) => {
      const author = profileMap.get(post.authorId);
      const poll = pollByPost.get(post.id);
      const quoted = post.quotedPostId ? quotedMap.get(post.quotedPostId) : undefined;
      const quotedAuthor = quoted ? profileMap.get(quoted.authorId) : undefined;

      return {
        id: post.id,
        authorId: post.authorId,
        authorName: author?.displayName ?? 'Thành viên',
        authorUsername: author?.username ?? 'member',
        authorAvatar: author?.avatarUrl ?? null,
        content: post.content,
        contentWarning: post.contentWarning ?? null,
        media: post.media ?? [],
        poll: poll
          ? {
              id: poll.id,
              expiresAt: poll.expiresAt?.toISOString(),
              totalVotes: poll.totalVotes,
              options: (optionsByPoll.get(poll.id) ?? []).map((o) => ({
                id: o.id,
                text: o.text,
                votesCount: o.votesCount,
                voted: voteByPoll.get(poll.id) === o.id,
              })),
            }
          : null,
        quotedPost: quoted
          ? {
              id: quoted.id,
              authorName: quotedAuthor?.displayName ?? 'Thành viên',
              authorUsername: quotedAuthor?.username ?? 'member',
              content: quoted.content,
            }
          : null,
        likesCount: post.likesCount,
        repliesCount: post.repliesCount,
        repostsCount: post.repostsCount,
        isLiked: likedSet.has(post.id),
        isReposted: repostedSet.has(post.id),
        isBookmarked: bookmarkedSet.has(post.id),
        createdAt: post.createdAt.toISOString(),
      };
    });
  }
}
