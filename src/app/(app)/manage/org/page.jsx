import { Guard } from '@/components/layout/Guard';
import { OrgScreen } from '@/features/org/OrgScreen';
import { ORG_LABEL } from '@/lib/nav';

export default function OrgPage() {
  return (
    <Guard title={ORG_LABEL} capability="config.global">
      <OrgScreen />
    </Guard>
  );
}
