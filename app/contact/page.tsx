import { BareLayout } from '../../components/layout/BareLayout';
import { PlaceholderPage } from '../../components/layout/PlaceholderPage';

export default function ContactPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="اتصل بنا"
        description="بيانات التواصل المباشرة ونموذج إرسال الرسائل يتفعلان في الشريحة S05."
        scopeLabel="S05"
        backHref="/"
        backLabel="العودة إلى الرئيسية"
      />
    </BareLayout>
  );
}
