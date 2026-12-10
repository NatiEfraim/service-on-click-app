import { Guard } from '@/components/layout/Guard';
import { HatchScreen } from '@/features/hatch/HatchScreen';

export default function Page() {
  return (
    <Guard title={'צוהר דיגיטלי'} superAdmin>
      <HatchScreen />
    </Guard>
  );
}
