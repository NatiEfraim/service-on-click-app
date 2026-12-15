import { Guard } from '@/components/layout/Guard';
import { RanksScreen } from '@/features/org/RanksScreen';

export default function RanksPage() {
  return (
    <Guard title="דרגות" capability="config.global">
      <RanksScreen />
    </Guard>
  );
}
