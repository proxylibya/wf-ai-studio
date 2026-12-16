import { BareLayout } from '../../../components/layout/BareLayout';
import { PlaceholderPage } from '../../../components/layout/PlaceholderPage';

export default function AdminPartsPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="إدارة القطع"
        description="تعديل القطع وإضافتها يدويا تتفعل في الشريحة S06."
        scopeLabel="S06"
        backHref="/admin"
        backLabel="العودة إلى الإدارة"
      />
    </BareLayout>
  );
}
