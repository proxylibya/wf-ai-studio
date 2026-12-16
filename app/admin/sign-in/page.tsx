import { BareLayout } from '../../../components/layout/BareLayout';
import { SignInForm } from '../../../components/auth/SignInForm';

export default function AdminSignInPage() {
  return (
    <BareLayout>
      <SignInForm scope="admin" />
    </BareLayout>
  );
}
