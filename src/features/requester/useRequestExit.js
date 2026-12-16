'use client';

import { useLeaveGuard } from '@/lib/useLeaveGuard';
import { useConfirm } from '@/providers/UiProvider';

// the text stays as a draft, so the question differs from the guard's usual "changes will be lost"
const LEAVE_QUESTION = { title: 'לצאת מהטופס?', body: 'הטקסט שמילאת יישמר כטיוטה. קבצים שצורפו לא יישמרו.', confirmLabel: 'יציאה', cancelLabel: 'להישאר' };
const CANCEL_QUESTION = { title: 'לבטל את הקריאה?', body: 'כל מה שמילאת יימחק.', confirmLabel: 'ביטול הקריאה', cancelLabel: 'להמשיך למלא', tone: 'danger' };

/**
 * The ways out of the request form while there is unsent input (`dirty`): `leave` (back, breadcrumbs) keeps the draft,
 * `cancel` discards it. Links elsewhere in the app and closing the tab are guarded too.
 */
export function useRequestExit({ dirty, onExit, discard }) {
  const confirm = useConfirm();
  const confirmLeave = useLeaveGuard(dirty, LEAVE_QUESTION);
  const leave = async () => {
    if (await confirmLeave()) onExit();
  };
  const cancel = async () => {
    if (dirty && !(await confirm(CANCEL_QUESTION))) return;
    discard();
    onExit();
  };
  return { leave, cancel };
}
