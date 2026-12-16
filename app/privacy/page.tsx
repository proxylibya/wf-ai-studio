import { BareLayout } from '../../components/layout/BareLayout';
import { PlaceholderPage } from '../../components/layout/PlaceholderPage';

export default function PrivacyPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="سياسة الخصوصية"
        description="تفاصيل سياسة الخصوصية والاحتفاظ بالملفات لمدة 90 يوما من تاريخ الرفع تتفعل في الشريحة S07."
        scopeLabel="S07"
        backHref="/"
        backLabel="العودة إلى الرئيسية"
      />
    </BareLayout>
  );
}
