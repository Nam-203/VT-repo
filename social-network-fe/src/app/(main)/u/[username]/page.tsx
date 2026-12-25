import type { Metadata } from 'next';
import { dehydrate, HydrationBoundary } from '@tanstack/react-query';
import { serverApiGet } from '@/lib/http/server-api';
import { getServerQueryClient } from '@/lib/query/get-query-client';
import type { PublicProfile } from '@/services/social.service';
import { PublicProfileClient } from '../../_components/PublicProfileClient';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ username: string }>;
}): Promise<Metadata> {
  const { username } = await params;
  const profile = await serverApiGet<PublicProfile>(
    `/users/${encodeURIComponent(username)}`
  );
  const title = profile ? `${profile.displayName} (@${profile.username})` : `@${username}`;
  const description =
    profile?.bio || `Xem trang cá nhân và bài viết của @${username} trên Vòng Tròn.`;

  return {
    title,
    description,
    openGraph: {
      type: 'profile',
      title,
      description,
      username,
    },
  };
}

export default async function PublicProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const queryClient = getServerQueryClient();
  const initialProfile = await serverApiGet<PublicProfile>(
    `/users/${encodeURIComponent(username)}`
  );

  if (initialProfile) {
    queryClient.setQueryData(['profile', username], initialProfile);
  }

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <PublicProfileClient username={username} />
    </HydrationBoundary>
  );
}
