import { BareLayout } from '../../components/layout/BareLayout';
import { ContactForm } from '../../components/support/ContactForm';

export default function ContactPage() {
  return (
    <BareLayout maxWidthClass="max-w-xl">
      <ContactForm />
    </BareLayout>
  );
}
