import { awaitsExport } from '@/components/ui/PendingExportTag';
import { createUnitHref } from './vaticanSync';

export const activeDepartments = (unit) => (unit?.departments ?? []).filter((department) => department.is_active);

const STEPS = [
  { id: 'listed', label: 'משיכת רשימת היחידות מ-Vatican', done: (unit, vaticanId) => Boolean(unit || vaticanId) },
  { id: 'created', label: 'יצירת היחידה, עם שם באפליקציה', done: (unit) => Boolean(unit) },
  { id: 'departments', label: 'הוספת מחלקה אחת לפחות', done: (unit) => activeDepartments(unit).length > 0 },
  { id: 'sent', label: 'שליחת היחידה לאפליקציה', done: (unit) => Boolean(unit) && !awaitsExport(unit.is_exported) },
];

export const unitSteps = (unit, vaticanId = null) =>
  STEPS.map(({ id, label, done }) => ({ id, label, done: done(unit, vaticanId) })).filter((step) => step.id !== 'listed' || !step.done);

export const missingStep = (unit, vaticanId = null) => unitSteps(unit, vaticanId).find((step) => !step.done)?.id ?? null;

export const STEP_TAG = {
  created: 'לא במערכת',
  departments: 'ללא מחלקה',
  sent: 'ממתינה לשליחה',
};

export const STEP_REASON = {
  listed: 'היחידה לא נמצאת ברשימת היחידות של המערכת. יש למשוך תחילה את היחידות מ-Vatican, ואז ליצור אותה.',
  created: 'היחידה עוד לא נוצרה במערכת. יש ליצור אותה עם שם באפליקציה, ולהוסיף לה מחלקה אחת לפחות.',
  departments: 'אין ליחידה מחלקה פעילה. יש להוסיף לה מחלקה אחת לפחות.',
  sent: 'היחידה ממתינה לשליחה לאפליקציה. היא נשלחת לבד, בדרך כלל תוך 15 דקות, ואפשר לשלוח אותה כבר עכשיו במסך צוהר דיגיטלי.',
};

export function stepAction(step, { unitId = null, vaticanId = null } = {}) {
  switch (step) {
    case 'listed':
      return { label: 'למשיכת היחידות', icon: 'sync', href: '/manage/vatican-sync' };
    case 'created':
      return { label: 'ליצירת היחידה', icon: 'plus', href: createUnitHref(vaticanId) };
    case 'departments':
      return { label: 'להוספת מחלקה', icon: 'plus', href: `/manage/org?unit=${unitId}` };
    case 'sent':
      return { label: 'למסך צוהר דיגיטלי', icon: 'sync', href: '/manage/hatch' };
    default:
      return null;
  }
}
