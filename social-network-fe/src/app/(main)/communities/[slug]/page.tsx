import type { Metadata } from 'next';
import { CommunityDetailClient } from '../../_components/CommunityDetailClient';

async function fetchCommunityName(slug: string): Promise<string | null> {
  try {
    const res = await fetch(
      `http://localhost:3000/api/v1/communities/${encodeURIComponent(slug)}`,
      { next: { revalidate: 60 } }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { name?: string } };
    return json.data?.name ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const name = await fetchCommunityName(slug);
  return { title: `${name ?? 'Chi tiết cộng đồng'} — Cộng đồng` };
}

export default async function CommunityDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <CommunityDetailClient slug={slug} />;
}
