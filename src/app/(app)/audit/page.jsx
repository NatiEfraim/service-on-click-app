import { Guard } from '@/components/layout/Guard';
import { AuditScreen } from '@/features/audit/AuditScreen';

export default function Page() {
  return (
    <Guard title={'היסטוריית שינויים'} capability="audit.view">
      <AuditScreen />
    </Guard>
  );
}
