import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Vòng Tròn — Mạng xã hội thế hệ mới cho người Việt',
    short_name: 'Vòng Tròn',
    description:
      'Kết nối, chia sẻ bài viết, thảo luận cộng đồng, xem video ngắn Reels và nhắn tin gọi thoại bảo mật.',
    start_url: '/',
    display: 'standalone',
    lang: 'vi',
    background_color: '#F6F8FB',
    theme_color: '#2563EB',
  };
}
