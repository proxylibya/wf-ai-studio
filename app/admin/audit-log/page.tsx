import { AdminAuditLogTable } from '../../../components/admin/AdminAuditLogTable';
import { AdminShell } from '../../../components/admin/AdminShell';

export default function AdminAuditLogPage() {
  return (
    <AdminShell>
      <AdminAuditLogTable />
    </AdminShell>
  );
}
