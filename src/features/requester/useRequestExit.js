'use client';

import { useLeaveGuard } from '@/lib/useLeaveGuard';
import { useConfirm } from '@/providers/UiProvider';

const LEAVE_QUESTION = { title: 'לצאת מהטופס?', body: 'הטקסט שמילאת יישמר כטיוטה. קבצים שצורפו לא יישמרו.', confirmLabel: 'יציאה', cancelLabel: 'להישאר' };
const CANCEL_QUESTION = { title: 'לבטל את הקריאה?', body: 'כל מה שמילאת יימחק.', confirmLabel: 'ביטול הקריאה', cancelLabel: 'להמשיך למלא', tone: 'danger' };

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
