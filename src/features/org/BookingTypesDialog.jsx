'use client';

import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ErrorNotice, FormError, Loading } from '@/components/ui/Feedback';
import { FormDialog } from '@/components/ui/FormDialog';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { isHiddenType } from '@/lib/hiddenTypes';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';
import { useAfterOrgChange } from './useAfterOrgChange';
import { DomainToggleCards } from '@/components/booking/DomainToggleCards';
import './org.css';

const SECTION_OF_DOMAIN = { camp: 'service', infosec: 'infosec', ict: 'ict' };

export function BookingTypesDialog({ unit, department = null, onClose }) {
  const confirm = useConfirm();
  const submitting = useRef(false);
  const afterChange = useAfterOrgChange();
  const forDepartment = department !== null;

  const query = useQuery({
    queryKey: keys.orgBookingTypes(forDepartment ? 'department' : 'unit', forDepartment ? department.id : unit.id),
    queryFn: ({ signal }) =>
      forDepartment ? orgApi.departmentBookingTypes(department.id, signal) : orgApi.unitBookingTypes(unit.id, signal),
  });

  const [edits, setEdits] = useState({});
  const [formError, setFormError] = useState('');

  const rows = query.data ?? [];
  const shownRows = rows.filter((row) => !isHiddenType(row.id));
  const checkedOf = (row) => edits[row.id] ?? row.assigned;
  const dirty = rows.some((row) => checkedOf(row) !== row.assigned);

  function setMany(ids, checked) {
    setEdits((prev) => {
      const next = { ...prev };
      ids.forEach((id) => {
        next[id] = checked;
      });
      return next;
    });
  }

  const mutation = useSaveMutation({
    mutationFn: (ids) =>
      forDepartment ? orgApi.syncDepartmentBookingTypes(department.id, ids) : orgApi.syncUnitBookingTypes(unit.id, ids),
    success: (result) => result.message || 'סוגי הקריאות נשמרו.',
    reload: afterChange,
    onSaved: onClose,
    onFailed: (error) => setFormError(error.message || 'השמירה נכשלה.'),
    onHandled: onClose,
  });

  async function submit() {
    if (submitting.current || mutation.isPending) return;
    submitting.current = true;
    try {
      await submitOnce();
    } finally {
      submitting.current = false;
    }
  }

  async function submitOnce() {
    if (query.isPending || query.isError || mutation.isPending) return;
    setFormError('');
    const removed = rows.filter((row) => row.assigned && !checkedOf(row));
    if (!forDepartment && removed.length) {
      const ok = await confirm({
        title: 'להסיר סוגי קריאות מהיחידה?',
        body: `אנשי היחידה לא יוכלו לפתוח יותר קריאות מסוג זה (${removed.map((row) => row.display_name || row.name).join(', ')}), והסוג יוסר גם מכל המחלקות של היחידה.`,
        confirmLabel: 'הסרה ושמירה',
        cancelLabel: 'ביטול',
        tone: 'danger',
      });
      if (!ok) return;
    }
    mutation.mutate(rows.filter(checkedOf).map((row) => row.id));
  }

  return (
    <FormDialog
      dirty={dirty}
      title={forDepartment ? `סוגי קריאות - מחלקת ${department.name}` : `סוגי קריאות - יחידת ${unit.name}`}
      onClose={onClose}
      busy={mutation.isPending}
      submitDisabled={query.isPending || query.isError}
      onSubmit={submit}
      wide
    >
      <div className="org-dialog">
        <p className="small muted" style={{ margin: 0 }}>
          {forDepartment
            ? 'לבחירה עומדים רק הסוגים המשויכים ליחידה. סוגי מפקדת המחנה שמשויכים למחלקה נשלחים לאפליקציה, ושם אנשי המחלקה יראו רק אותם. בפורטל השיוך עדיין אינו מגביל את אנשי המחלקה.'
            : 'השיוך קובע אילו סוגי קריאות אנשי היחידה יכולים לפתוח בפורטל, והוא חל מיד עם השמירה. סוג שנוסף ליחידה נוסף גם לכל המחלקות שלה, וסוג שהוסר ממנה מוסר גם מהן. סוגי מפקדת המחנה נשלחים גם לאפליקציה.'}
        </p>
        {query.isPending ? (
          <Loading rows={4} />
        ) : query.isError ? (
          <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
        ) : shownRows.length ? (
          <DomainToggleCards
            rows={shownRows}
            isOn={checkedOf}
            savedOn={(row) => row.assigned}
            disabled={mutation.isPending}
            onSet={setMany}
            sectionOfRow={(row) => SECTION_OF_DOMAIN[row.domain] ?? 'service'}
          />
        ) : (
          <p className="small muted" style={{ margin: 0 }}>
            ליחידה אין סוגי קריאות משויכים, ולכן אין מה לשייך למחלקה.
          </p>
        )}
        <FormError>{formError}</FormError>
      </div>
    </FormDialog>
  );
}
