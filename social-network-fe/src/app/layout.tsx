import type { Metadata, Viewport } from 'next';
import { Be_Vietnam_Pro, Inter } from 'next/font/google';
import { AppProviders } from '@/providers/AppProviders';
import { clientEnv } from '@/lib/env';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-be-vietnam-pro',
  display: 'swap',
});

const inter = Inter({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-inter',
  display: 'swap',
});

const themeBootstrapScript = `(function(){try{var k='sn-theme';var s=localStorage.getItem(k);var d=s?s==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d);}catch(e){}})();`;

export const metadata: Metadata = {
  metadataBase: new URL(clientEnv.NEXT_PUBLIC_SITE_URL),
  title: {
    default: 'Vòng Tròn — Mạng xã hội thế hệ mới cho người Việt',
    template: '%s — Vòng Tròn',
  },
  description:
    'Kết nối, chia sẻ bài viết, thảo luận cộng đồng, xem video ngắn Reels và nhắn tin gọi thoại bảo mật.',
  applicationName: 'Vòng Tròn',
  openGraph: {
    type: 'website',
    locale: 'vi_VN',
    siteName: 'Vòng Tròn',
    title: 'Vòng Tròn — Mạng xã hội thế hệ mới cho người Việt',
    description:
      'Kết nối, chia sẻ bài viết, thảo luận cộng đồng, xem video ngắn Reels và nhắn tin gọi thoại bảo mật.',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Vòng Tròn — Mạng xã hội thế hệ mới cho người Việt',
    description:
      'Kết nối, chia sẻ bài viết, thảo luận cộng đồng, xem video ngắn Reels và nhắn tin gọi thoại bảo mật.',
  },
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#F6F8FB' },
    { media: '(prefers-color-scheme: dark)', color: '#0B1120' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnamPro.variable} ${inter.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body className="min-h-screen antialiased">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
