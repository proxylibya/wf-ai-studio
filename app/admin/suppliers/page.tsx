import { AdminShell } from '../../../components/admin/AdminShell';
import { AdminSuppliersTable } from '../../../components/admin/AdminSuppliersTable';

export default function AdminSuppliersPage() {
  return (
    <AdminShell>
      <AdminSuppliersTable />
    </AdminShell>
  );
}
