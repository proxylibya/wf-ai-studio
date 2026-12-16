import { BareLayout } from '../../../components/layout/BareLayout';
import { PlaceholderPage } from '../../../components/layout/PlaceholderPage';

export default function AdminSuppliersPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="إدارة الموردين"
        description="إدارة الموردين ودمجهم تتفعل في الشريحة S06."
        scopeLabel="S06"
        backHref="/admin"
        backLabel="العودة إلى الإدارة"
      />
    </BareLayout>
  );
}
