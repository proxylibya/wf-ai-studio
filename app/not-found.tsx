import { BareLayout } from '../components/layout/BareLayout';
import { PlaceholderPage } from '../components/layout/PlaceholderPage';

export default function NotFoundPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="404 — الصفحة غير موجودة"
        description="المسار المطلوب غير متاح أو تم نقله. يمكنك العودة إلى الصفحة الرئيسية."
        scopeLabel="404"
        backHref="/"
        backLabel="العودة إلى الرئيسية"
      />
    </BareLayout>
  );
}
