import type { Metadata } from 'next';
import { MessagesClient } from '../_components/MessagesClient';

export const metadata: Metadata = { title: 'Tin nhắn' };

export default function MessagesPage() {
  return <MessagesClient />;
}
