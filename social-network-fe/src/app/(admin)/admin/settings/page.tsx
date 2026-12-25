import type { Metadata } from 'next';
import { AdminSettingsClient } from '../_components/AdminSettingsClient';

export const metadata: Metadata = { title: 'Cấu hình động — Admin Console' };

export default function AdminSettingsPage() {
  return <AdminSettingsClient />;
}
