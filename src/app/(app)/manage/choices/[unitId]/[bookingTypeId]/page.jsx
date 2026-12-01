import { Guard } from '@/components/layout/Guard';
import { ChoicesScreen } from '@/features/settings/ChoicesScreen';

export const metadata = { title: 'ניהול בחירות' };

export default function Page() {
  return (
    <Guard domains message="ניהול הבחירות שמור למנהל סוג הקריאה ביחידתו.">
      <ChoicesScreen />
    </Guard>
  );
}
