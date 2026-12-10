import { Guard } from '@/components/layout/Guard';
import { DomainsScreen } from '@/features/settings/DomainsScreen';

export default function Page() {
  return (
    <Guard title={'תחומי שירות'} domains>
      <DomainsScreen />
    </Guard>
  );
}
