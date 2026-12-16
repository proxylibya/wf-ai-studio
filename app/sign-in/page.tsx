import { BareLayout } from '../../components/layout/BareLayout';
import { SignInForm } from '../../components/auth/SignInForm';

export default function SignInPage() {
  return (
    <BareLayout>
      <SignInForm scope="merchant" />
    </BareLayout>
  );
}
