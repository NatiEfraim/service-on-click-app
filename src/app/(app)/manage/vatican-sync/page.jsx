import { Guard } from '@/components/layout/Guard';
import { VaticanSyncScreen } from '@/features/org/VaticanSyncScreen';

export default function Page() {
  return (
    <Guard title={'משיכה מ-Vatican'} superAdmin>
      <VaticanSyncScreen />
    </Guard>
  );
}
