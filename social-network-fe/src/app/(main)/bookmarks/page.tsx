import type { Metadata } from 'next';
import { BookmarksClient } from '../_components/BookmarksClient';

export const metadata: Metadata = { title: 'Đã lưu' };

export default function BookmarksPage() {
  return <BookmarksClient />;
}
