import { Chip } from './Chips';

const PENDING_TIP = 'השינוי נשמר באתר ויישלח לאפליקציה בייצוא הבא.';

/** A record changed here and not yet written into an export file for the mobile application. */
export function PendingExportTag({ feminine = false }) {
  return (
    <Chip tone="info" title={PENDING_TIP}>
      {feminine ? 'ממתינה לשליחה לאפליקציה' : 'ממתין לשליחה לאפליקציה'}
    </Chip>
  );
}

/** True only when the API says the record is not exported yet; a missing flag shows no tag. */
export const awaitsExport = (flag) => flag === false;
