import type { Metadata } from 'next';
import { AdminDashboardClient } from './_components/AdminDashboardClient';

export const metadata: Metadata = { title: 'Tổng quan — Admin Console' };

export default function AdminDashboardPage() {
  return <AdminDashboardClient />;
}
