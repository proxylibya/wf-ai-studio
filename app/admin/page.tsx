import { BareLayout } from '../../components/layout/BareLayout';
import { PlaceholderPage } from '../../components/layout/PlaceholderPage';

export default function AdminDashboardPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="لوحة قيادة الإدارة"
        description="هيكل AdminShell ولوحة القيادة الإدارية والإحصاءات تتفعل في الشريحة S06."
        scopeLabel="S06"
        backHref="/admin/sign-in"
        backLabel="تسجيل دخول الإدارة"
      />
    </BareLayout>
  );
}
