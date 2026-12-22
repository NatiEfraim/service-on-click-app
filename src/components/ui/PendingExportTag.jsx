import { Chip } from './Chips';

const PENDING_TIP = 'השינוי נשמר באתר ויישלח לאפליקציה בייצוא הבא.';

export function PendingExportTag({ feminine = false }) {
  return (
    <Chip tone="info" title={PENDING_TIP}>
      {feminine ? 'ממתינה לשליחה לאפליקציה' : 'ממתין לשליחה לאפליקציה'}
    </Chip>
  );
}

export const awaitsExport = (flag) => flag === false;
