import type { Metadata } from 'next';
import { AdminUsersClient } from '../_components/AdminUsersClient';

export const metadata: Metadata = { title: 'Quản lý tài khoản — Admin Console' };

export default function AdminUsersPage() {
  return <AdminUsersClient />;
}
