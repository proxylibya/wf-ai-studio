import { BareLayout } from '../../../components/layout/BareLayout';
import { PlaceholderPage } from '../../../components/layout/PlaceholderPage';

export default function AdminFilesPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="إدارة الملفات"
        description="مراجعة الكتالوجات وحذفها وإعادة معالجتها تتفعل في الشريحة S06."
        scopeLabel="S06"
        backHref="/admin"
        backLabel="العودة إلى الإدارة"
      />
    </BareLayout>
  );
}
