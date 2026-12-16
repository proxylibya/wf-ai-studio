import { AdminShell } from '../../../components/admin/AdminShell';
import { AdminUsersTable } from '../../../components/admin/AdminUsersTable';

export default function AdminUsersPage() {
  return (
    <AdminShell>
      <AdminUsersTable />
    </AdminShell>
  );
}
