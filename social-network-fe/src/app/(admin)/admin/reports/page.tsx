import type { Metadata } from 'next';
import { AdminReportsClient } from '../_components/AdminReportsClient';

export const metadata: Metadata = { title: 'Báo cáo vi phạm — Admin Console' };

export default function AdminReportsPage() {
  return <AdminReportsClient />;
}
