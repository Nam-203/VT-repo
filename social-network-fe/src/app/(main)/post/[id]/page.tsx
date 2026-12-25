import type { Metadata } from 'next';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { serverApiGet } from '@/lib/http/server-api';
import { getServerQueryClient } from '@/lib/query/get-query-client';
import type { PostDetail } from '@/services/social.service';
import { PostDetailClient } from '../../_components/PostDetailClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = await serverApiGet<PostDetail>(`/posts/${encodeURIComponent(id)}`);
  if (!post) {
    return { title: 'Chi tiết bài viết' };
  }
  const snippet = post.content.replace(/\s+/g, ' ').trim().slice(0, 140);
  return {
    title: `${post.authorName}: "${snippet.slice(0, 50)}${snippet.length > 50 ? '…' : ''}"`,
    description: snippet,
    openGraph: {
      type: 'article',
      title: `Bài viết của ${post.authorName}`,
      description: snippet,
      publishedTime: post.createdAt,
    },
  };
}

export default async function PostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const queryClient = getServerQueryClient();
  const initialPost = await serverApiGet<PostDetail>(`/posts/${encodeURIComponent(id)}`);

  if (initialPost) {
    queryClient.setQueryData(['post', id], initialPost);
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PostDetailClient id={id} />
    </HydrationBoundary>
  );
}
