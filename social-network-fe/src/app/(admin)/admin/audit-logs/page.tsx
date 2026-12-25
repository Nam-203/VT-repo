import type { Metadata } from 'next';
import { AdminAuditLogsClient } from '../_components/AdminAuditLogsClient';

export const metadata: Metadata = { title: 'Audit Logs — Admin Console' };

export default function AdminAuditLogsPage() {
  return <AdminAuditLogsClient />;
}
