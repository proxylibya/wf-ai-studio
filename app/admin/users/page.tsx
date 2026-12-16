import { BareLayout } from '../../../components/layout/BareLayout';
import { PlaceholderPage } from '../../../components/layout/PlaceholderPage';

export default function AdminUsersPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="إدارة المستخدمين"
        description="عرض التجار والحظر والحذف المنطقي وتجاوز الحصة تتفعل في الشريحة S06."
        scopeLabel="S06"
        backHref="/admin"
        backLabel="العودة إلى الإدارة"
      />
    </BareLayout>
  );
}
