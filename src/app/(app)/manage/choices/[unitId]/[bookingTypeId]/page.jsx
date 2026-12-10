import { Guard } from '@/components/layout/Guard';
import { ChoicesScreen } from '@/features/settings/ChoicesScreen';

export default function Page() {
  return (
    <Guard title={'ניהול בחירות'} domains>
      <ChoicesScreen />
    </Guard>
  );
}
