import { Guard } from '@/components/layout/Guard';
import { SyncScreen } from '@/features/sync/SyncScreen';

export default function Page() {
  return (
    <Guard title={'סנכרון עם האפליקציה'} capability="sync.view">
      <SyncScreen />
    </Guard>
  );
}
