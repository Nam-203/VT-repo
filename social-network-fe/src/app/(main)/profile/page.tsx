import type { Metadata } from 'next';
import { ProfileClient } from '../_components/ProfileClient';

export const metadata: Metadata = { title: 'Hồ sơ cá nhân' };

export default function ProfilePage() {
  return <ProfileClient />;
}
