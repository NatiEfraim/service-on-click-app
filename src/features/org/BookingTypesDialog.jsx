'use client';

import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { TOPIC_SECTIONS } from '@/components/booking/CategoryGroup';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { ErrorNotice, FormError, Loading } from '@/components/ui/Feedback';
import { FormDialog } from '@/components/ui/FormDialog';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { domainColor } from '@/lib/labels';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';
import { useAfterOrgChange } from './useAfterOrgChange';
import './org.css';

/** The server's `domain` of a booking-type row → the main category (TOPIC_SECTIONS) that labels its group. */
const SECTION_OF_DOMAIN = { camp: 'service', infosec: 'infosec', ict: 'ict' };

/**
 * Which booking types a unit offers, or which of its unit's a department is wired to - a checklist grouped the way
 * the catalog is (מפקדת מחנה, ביטחון מידע, תקשוב), saved as one whole set (the PUT replaces).
 * The unit's set is live behavior - its people see exactly these types in the requester portal, so removals ask
 * first. The department's is bookkeeping for now: stored and shown, not yet enforced - the hint says so.
 */
export function BookingTypesDialog({ unit, department = null, onClose }) {
  const confirm = useConfirm();
  const afterChange = useAfterOrgChange();
  const forDepartment = department !== null;

  const query = useQuery({
    queryKey: keys.orgBookingTypes(forDepartment ? 'department' : 'unit', forDepartment ? department.id : unit.id),
    queryFn: ({ signal }) =>
      forDepartment ? orgApi.departmentBookingTypes(department.id, signal) : orgApi.unitBookingTypes(unit.id, signal),
  });

  const [edits, setEdits] = useState({}); // id -> checked, overlaying the fetched `assigned`
  const [formError, setFormError] = useState('');

  const rows = query.data ?? [];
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
    setFormError('');
    const removed = rows.filter((row) => row.assigned && !checkedOf(row));
    if (!forDepartment && removed.length) {
      const ok = await confirm({
        title: 'להסיר סוגי קריאות מהיחידה?',
        body: `אנשי היחידה לא יוכלו לפתוח יותר קריאות מסוג זה (${removed.map((row) => row.display_name || row.name).join(', ')}).`,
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
    >
      <div style={{ display: 'grid', gap: 14 }}>
        <p className="small muted" style={{ margin: 0 }}>
          {forDepartment
            ? 'שיוך תצוגתי - אינו מגביל עדיין את אנשי המחלקה. לבחירה עומדים רק הסוגים המשויכים ליחידה.'
            : 'השיוך קובע אילו סוגי קריאות אנשי היחידה יכולים לפתוח בפורטל, והוא חל מיד עם השמירה.'}
        </p>
        {query.isPending ? (
          <Loading rows={4} />
        ) : query.isError ? (
          <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
        ) : rows.length ? (
          <>
            <div className="org-bt-all">
              <Button size="sm" variant="ghost" disabled={mutation.isPending} onClick={() => setMany(rows.map((row) => row.id), true)}>
                בחר הכל
              </Button>
              <Button size="sm" variant="ghost" disabled={mutation.isPending} onClick={() => setMany(rows.map((row) => row.id), false)}>
                נקה הכל
              </Button>
            </div>
            {TOPIC_SECTIONS.map((section) => {
            const sectionRows = rows.filter((row) => (SECTION_OF_DOMAIN[row.domain] ?? 'service') === section.id);
            if (!sectionRows.length) return null;
            const checkedCount = sectionRows.filter(checkedOf).length;
            const groupAllChecked = checkedCount === sectionRows.length;
            const groupIndeterminate = checkedCount > 0 && !groupAllChecked;
            return (
              <section key={section.id} className="org-bt-group">
                <div className="org-bt-group-head">
                  <Checkbox
                    checked={groupAllChecked}
                    indeterminate={groupIndeterminate}
                    disabled={mutation.isPending}
                    aria-label={`${groupAllChecked ? 'נקה' : 'בחר'} את כל ${section.label}`}
                    onChange={() => setMany(sectionRows.map((row) => row.id), !groupAllChecked)}
                  />
                  <h3>{section.label}</h3>
                </div>
                {sectionRows.map((row) => (
                  <Checkbox
                    key={row.id}
                    checked={checkedOf(row)}
                    disabled={mutation.isPending}
                    style={{ '--cbx': domainColor(row.id) }}
                    onChange={(event) => {
                      const checked = event.target.checked;
                      setEdits((prev) => ({ ...prev, [row.id]: checked }));
                    }}
                  >
                    {row.display_name || row.name}
                  </Checkbox>
                ))}
              </section>
            );
            })}
          </>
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
