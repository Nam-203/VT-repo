import type { Metadata } from 'next';
import { AdminRolesClient } from '../_components/AdminRolesClient';

export const metadata: Metadata = { title: 'Phân quyền RBAC — Admin Console' };

export default function AdminRolesPage() {
  return <AdminRolesClient />;
}
