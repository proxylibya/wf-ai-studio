import { AdminFilesTable } from '../../../components/admin/AdminFilesTable';
import { AdminShell } from '../../../components/admin/AdminShell';

export default function AdminFilesPage() {
  return (
    <AdminShell>
      <AdminFilesTable />
    </AdminShell>
  );
}
