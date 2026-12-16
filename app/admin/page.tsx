import { AdminDashboardView } from '../../components/admin/AdminDashboardView';
import { AdminShell } from '../../components/admin/AdminShell';

export default function AdminDashboardPage() {
  return (
    <AdminShell>
      <AdminDashboardView />
    </AdminShell>
  );
}
