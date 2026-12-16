import { BareLayout } from '../../components/layout/BareLayout';
import { PlaceholderPage } from '../../components/layout/PlaceholderPage';

export default function TermsPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="شروط الاستخدام"
        description="شروط استخدام منصة وفر للبحث والفهرسة تتفعل في الشريحة S07."
        scopeLabel="S07"
        backHref="/"
        backLabel="العودة إلى الرئيسية"
      />
    </BareLayout>
  );
}
