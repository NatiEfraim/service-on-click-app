import { Guard } from '@/components/layout/Guard';
import { SettingsScreen } from '@/features/settings/SettingsScreen';

export default function Page() {
  return (
    <Guard title={'הגדרות תחום'} domains>
      <SettingsScreen />
    </Guard>
  );
}
