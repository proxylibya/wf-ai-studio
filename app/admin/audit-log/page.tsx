import { BareLayout } from '../../../components/layout/BareLayout';
import { PlaceholderPage } from '../../../components/layout/PlaceholderPage';

export default function AdminAuditLogPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="سجل النشاط"
        description="عرض سجل AuditLog الإلحاقي لعمليات الإدارة يتفعل في الشريحة S06."
        scopeLabel="S06"
        backHref="/admin"
        backLabel="العودة إلى الإدارة"
      />
    </BareLayout>
  );
}
