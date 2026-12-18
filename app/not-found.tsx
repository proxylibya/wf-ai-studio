import { BareLayout } from '../components/layout/BareLayout';
import { NotFoundView } from '../components/layout/NotFoundView';

export default function NotFoundPage() {
  return (
    <BareLayout maxWidthClass="max-w-md">
      <NotFoundView />
    </BareLayout>
  );
}
