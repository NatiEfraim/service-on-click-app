'use client';

import { useState } from 'react';
import { PermissionsCards } from '@/components/booking/PermissionsCards';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FormError, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { FormDialog } from '@/components/ui/FormDialog';
import { Reveal } from '@/components/ui/Reveal';
import { Select } from '@/components/ui/Select';
import { cellKey, REQUESTER, withRowRoles } from '@/features/people/permissions';
import { peopleText } from '@/lib/format';
import { useToggleSet } from '@/lib/useToggleSet';
import { carNote, groupProblem, hasOfficer, NEW_GROUP, peopleIn, pickableRanks, ranksText, rolesMatrix, sameGroup, SCOPE } from './rankRoles';

const DEPARTMENT_HINT = 'המחלקה ניתנת למי שאין לו מחלקה. מי שכבר משויך למחלקה שהאפליקציה מכירה נשאר בה, ומי שמשויך למחלקה אחרת לא יקבל את התפקיד.';

const pickedText = (count, people) => (count ? `${count === 1 ? 'נבחרה דרגה אחת' : `נבחרו ${count} דרגות`}, ${peopleText(people)}.` : 'עדיין לא נבחרו דרגות.');

export function RankRolesDialog({ choices, scope, group = null, takenIds, typeName, onSave, onClose }) {
  const [start] = useState(group ?? NEW_GROUP);
  const [picked, togglePicked, setPicked] = useToggleSet(start.rankIds);
  const [edits, setEdits] = useState(start.edits);
  const [departmentId, setDepartmentId] = useState(start.departmentId);
  const [problem, setProblem] = useState('');

  const ranks = pickableRanks(choices, scope, start.rankIds);
  const free = ranks.filter((rank) => !takenIds.includes(rank.id));
  const draft = { rankIds: choices.ranks.map((rank) => rank.id).filter((id) => picked.has(id)), edits, departmentId };
  const officer = hasOfficer(choices, draft);
  const allPicked = free.length > 0 && free.every((rank) => picked.has(rank.id));

  const change = (apply) => (...values) => {
    apply(...values);
    setProblem('');
  };
  const setRoles = change((row, roles) => setEdits((current) => withRowRoles(current, row, roles)));
  const setRequester = change((row, value) => setEdits((current) => ({ ...current, [cellKey(REQUESTER, row.bookingTypeId)]: value })));

  function submit() {
    const found = groupProblem(choices, draft);
    if (found) setProblem(found);
    else onSave({ ...draft, departmentId: officer ? departmentId : null });
  }

  return (
    <FormDialog
      wide
      title={`הרשאות לפי דרגה${draft.rankIds.length ? `: ${ranksText(choices, draft.rankIds)}` : ''}`}
      submitLabel={group ? 'עדכון' : 'הוספה'}
      dirty={!sameGroup(choices, draft, start)}
      onSubmit={submit}
      onClose={onClose}
    >
      <Field as="div" label={scope === SCOPE.EVERYBODY ? 'דרגות של אנשי היחידה' : 'דרגות של מי שנכנס עכשיו'}>
        <div className="by-rank-picks">
          <Checkbox checked={allPicked} indeterminate={!allPicked && picked.size > 0} disabled={!free.length} onChange={change(() => setPicked(new Set(allPicked ? [] : free.map((rank) => rank.id))))}>
            כל הדרגות
          </Checkbox>
          {ranks.map((rank) => {
            const people = peopleIn(choices.ranks, [rank.id], scope);
            const taken = takenIds.includes(rank.id);
            return (
              <Button
                key={rank.id}
                size="sm"
                className="by-rank-pick"
                aria-pressed={picked.has(rank.id)}
                aria-label={`${rank.name}, ${peopleText(people)}`}
                disabled={taken}
                data-tip={taken ? 'הדרגה כבר נמצאת בקבוצה אחרת.' : undefined}
                onClick={change(() => togglePicked(rank.id))}
              >
                {rank.name} <span className="c">{people}</span>
              </Button>
            );
          })}
        </div>
        <p className="small muted by-rank-status" role="status">{pickedText(draft.rankIds.length, peopleIn(choices.ranks, draft.rankIds, scope))}</p>
      </Field>
      <Field as="div" label="הרשאות בכל תחום" hint="תחומי ביטחון מידע ותקשוב לא נקבעים כאן, ונשארים כמו היום.">
        <PermissionsCards matrix={rolesMatrix(choices, draft.rankIds)} edits={edits} onSetRoles={setRoles} onSetRequester={setRequester} typeName={typeName} />
      </Field>
      <Notice show={carNote(choices, draft) !== ''}>{carNote(choices, draft)}</Notice>
      <Reveal open={officer}>
        <Field label='המחלקה של רמ"ד תו"ב' hint={DEPARTMENT_HINT}>
          <Select value={departmentId ?? ''} all="בחירת מחלקה" options={choices.departments} onChange={change((event) => setDepartmentId(event.target.value ? Number(event.target.value) : null))} />
        </Field>
      </Reveal>
      <FormError>{problem}</FormError>
    </FormDialog>
  );
}
