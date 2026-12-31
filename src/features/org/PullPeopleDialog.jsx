'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Seg } from '@/components/ui/Controls';
import { FormError, Notice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { Fold } from '@/components/ui/Fold';
import { FormDialog } from '@/components/ui/FormDialog';
import { roleLabel } from '@/features/people/permissions';
import { toApiError } from '@/lib/api/client';
import { peopleText } from '@/lib/format';
import { useSession } from '@/providers/SessionProvider';
import { RankGroups } from './RankGroups';
import { groupErrors, managementGiven, peopleIn, previousPull, pullBody, rankChoices, restOf, SCOPE } from './rankRoles';
import { RankRolesDialog } from './RankRolesDialog';
import { SyncPreview } from './SyncPreview';
import { syncErrorMessage } from './vaticanSync';
import './org.css';

const SCOPE_TEXT = {
  [SCOPE.NOBODY]: 'כל מי שנכנס עכשיו מקבל הרשאות של משתמש רגיל, כמו היום. מי שכבר ביחידה נשאר כמו שהוא.',
  [SCOPE.ENTERING]: 'מי שנכנס עכשיו (חדש, חוזר לפעילות או עובר מיחידה אחרת) מקבל בדיוק את מה שתסמנו לדרגה שלו. מי שכבר ביחידה נשאר כמו שהוא.',
  [SCOPE.EVERYBODY]: 'מי שנכנס עכשיו מקבל בדיוק את מה שתסמנו לדרגה שלו. מי שכבר ביחידה מקבל את זה בנוסף למה שיש לו, ולא נלקחת ממנו שום הרשאה. מנהלי מערכת לא נספרים כאן ולא משתנים.',
};
const NO_GROUPS = 'עדיין לא נוספו דרגות. יש להוסיף דרגות, או לבחור "בלי חלוקה".';
const FIX_GROUPS = 'המשיכה לא התחילה: יש לתקן את הדרגות המסומנות.';

export function PullPeopleDialog({ unit, name, check, busy, onPull, onClose }) {
  const { typeName } = useSession();
  const { data: counts } = check;
  const [choices] = useState(() => rankChoices(check));
  const [previous] = useState(() => (choices ? previousPull(choices) : null));
  const [scope, setScope] = useState(SCOPE.NOBODY);
  const [groups, setGroups] = useState([]);
  const [editing, setEditing] = useState(null);
  const [failure, setFailure] = useState({ message: '', groups: {} });

  const noFailure = () => setFailure({ message: '', groups: {} });
  const divided = scope !== SCOPE.NOBODY;
  const given = choices ? managementGiven(choices, scope, groups) : [];
  const givenText = given.map(({ role, count }) => `${roleLabel(role)} - ${peopleText(count)}`).join(', ');
  const careful = given.length > 0 || counts.deleted > 0 || counts.unchecked > 0 || counts.canceled_bookings > 0;

  function choose(next, nextGroups = groups) {
    setScope(next);
    setGroups(nextGroups);
    noFailure();
  }

  function saveGroup(group) {
    choose(scope, editing.index === null ? [...groups, group] : groups.map((one, index) => (index === editing.index ? group : one)));
    setEditing(null);
  }

  async function pull() {
    if (busy) return;
    noFailure();
    if (divided && !groups.length) {
      setFailure({ message: NO_GROUPS, groups: {} });
      return;
    }
    try {
      await onPull(pullBody(unit.id, choices, scope, groups));
    } catch (e) {
      const error = toApiError(e);
      const refused = groupErrors(error.fieldErrors);
      setFailure({ message: Object.keys(refused).length ? FIX_GROUPS : syncErrorMessage(error), groups: refused });
    }
  }

  const everyRank = choices ? choices.ranks.map((rank) => rank.id) : [];
  const nobodyToGive = choices ? peopleIn(choices.ranks, everyRank, scope) === 0 : true;
  const allTaken = choices ? restOf(choices, groups).length === 0 : true;

  return (
    <FormDialog
      wide={choices !== null}
      title={`למשוך משתמשים ליחידה ${name}?`}
      submitLabel="משיכה"
      submitVariant={careful ? 'danger-solid' : 'primary'}
      busy={busy}
      dirty={groups.length > 0}
      note={given.length ? `תפקידי ניהול שיינתנו: ${givenText}.` : ''}
      onSubmit={() => void pull()}
      onClose={onClose}
    >
      <div>
        <SyncPreview counts={counts} byRank={divided && groups.length > 0} />
      </div>
      {choices ? (
        <section className="by-rank">
          <Field as="div" label="הרשאות לפי דרגה (לא חובה)">
            <Seg
              label="למי לתת הרשאות לפי דרגה"
              value={scope}
              onChange={(next) => choose(next)}
              options={[
                { value: SCOPE.NOBODY, label: 'בלי חלוקה' },
                { value: SCOPE.ENTERING, label: 'רק מי שנכנס עכשיו', count: peopleIn(choices.ranks, everyRank, SCOPE.ENTERING) },
                { value: SCOPE.EVERYBODY, label: 'כל אנשי היחידה', count: peopleIn(choices.ranks, everyRank, SCOPE.EVERYBODY) },
              ]}
            />
          </Field>
          <p className="small muted">{SCOPE_TEXT[scope]}</p>
          <Fold show={divided}>
            <div className="by-rank-body">
              {counts.unknown_rank > 0 ? (
                <Notice tone="warn">
                  {peopleText(counts.unknown_rank)} ברשימה עם דרגה שעוד לא נמשכה מ-Vatican. כדי לחלק הרשאות גם לפי הדרגות החסרות, יש לסגור את החלון ולמשוך קודם דרגות (שלב 02).
                </Notice>
              ) : null}
              {groups.length ? (
                <RankGroups
                  choices={choices}
                  scope={scope}
                  groups={groups}
                  errors={failure.groups}
                  disabled={busy}
                  typeName={typeName}
                  onEdit={(index) => setEditing({ index })}
                  onRemove={(removed) => choose(scope, groups.filter((_, index) => index !== removed))}
                />
              ) : null}
              <Button size="sm" icon="plus" disabled={busy || nobodyToGive || allTaken} data-tip={nobodyToGive ? 'אף אחד לא נכנס עכשיו ליחידה.' : allTaken ? 'כל הדרגות כבר נוספו.' : undefined} onClick={() => setEditing({ index: null })}>
                הוספת דרגות
              </Button>
            </div>
          </Fold>
          {previous && !groups.length ? (
            <Button size="sm" icon="sync" disabled={busy} onClick={() => choose(previous.scope, previous.groups)}>
              כמו במשיכה הקודמת
            </Button>
          ) : null}
        </section>
      ) : null}
      <FormError>{failure.message}</FormError>
      {editing ? (
        <RankRolesDialog
          choices={choices}
          scope={scope}
          group={editing.index === null ? null : groups[editing.index]}
          takenIds={groups.filter((_, index) => index !== editing.index).flatMap((group) => group.rankIds)}
          typeName={typeName}
          onSave={saveGroup}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </FormDialog>
  );
}
