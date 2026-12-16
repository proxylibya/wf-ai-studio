import { BareLayout } from '../../components/layout/BareLayout';
import { PlaceholderPage } from '../../components/layout/PlaceholderPage';

export default function FaqPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <PlaceholderPage
        embedded
        title="الأسئلة الشائعة"
        description="الإجابات المتكررة حول البحث والكتالوجات والحسابات تتفعل في الشريحة S07."
        scopeLabel="S07"
        backHref="/"
        backLabel="العودة إلى الرئيسية"
      />
    </BareLayout>
  );
}
