'use client';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chips';
import { initials } from '@/lib/format';
import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useSession } from '@/providers/SessionProvider';
import { grantChip, holdsControlOfficer } from './permissions';

const OFFICER_TIP = 'רמ"ד תו"ב - המחלקה קובעת אילו בקשות הוא רואה';
const OFFICER_MISSING = 'רמ"ד תו"ב חייב להיות משויך למחלקה';

/**
 * The person's department. For a רמ"ד תו"ב it is not an aside - that role is scoped by department on both systems, so
 * it decides which requests the person sees: it gets a chip, and a missing one is called out.
 */
function PersonDepartment({ department, officer }) {
  // the id with no name means the server did not load the relation for that call, never that there is no department
  const name = department ? department.name ?? 'מחלקה' : null;
  if (!officer) return <span className="small muted">{name ?? 'ללא מחלקה'}</span>;
  return name ? (
    <Chip tone="acc" title={OFFICER_TIP}>
      {name}
    </Chip>
  ) : (
    <Chip tone="warn" title={OFFICER_MISSING}>
      ללא מחלקה
    </Chip>
  );
}

/** One row per person with roles by domain and a button that opens permissions. */
export function PeopleTable({ rows, onOpen }) {
  const { typeName } = useSession();
  // `get-approvers` does not say where a person sits; only the full user list does
  const showAffiliation = rows.some((row) => row.affiliation !== null);
  // the role holders' list has no unit to put the department under, so it gets a column of its own
  const showDepartment = SHOW_DEPARTMENTS && !showAffiliation && rows.some((row) => row.department !== undefined);

  return (
    <div className="tbl-wrap">
      <table className="t">
        <thead>
          <tr>
            <th scope="col">משתמש</th>
            {showAffiliation ? <th scope="col">{SHOW_DEPARTMENTS ? 'יחידה ומחלקה' : 'יחידה'}</th> : null}
            {showDepartment ? <th scope="col">מחלקה</th> : null}
            <th scope="col">תפקידים לפי תחום</th>
            <th scope="col">
              <span className="sr">פעולות</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const label = row.name ?? `ת״ז ${row.personalId ?? ''}`.trim();
            const officer = holdsControlOfficer(row.grants);
            return (
              // mouse shortcut; the last-cell button is the keyboard path
              <tr key={row.uuid} className="clk" onClick={() => onOpen(row)}>
                <td>
                  <div className="ppl-user">
                    <span className="avatar" aria-hidden="true">
                      {initials(row.name) || '?'}
                    </span>
                    <div>
                      <b className={row.name ? undefined : 'nameless'}>{row.name ?? 'ללא שם'}</b>
                      <div className="ppl-ids">
                        {row.personalNumber ? (
                          <span>
                            מספר אישי <bdi className="serial">{row.personalNumber}</bdi>
                          </span>
                        ) : null}
                        {row.personalId ? (
                          <span>
                            ת״ז <bdi className="serial">{row.personalId}</bdi>
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </td>
                {showAffiliation ? (
                  <td>
                    {row.affiliation ? (
                      <>
                        {row.affiliation.unitName ?? 'ללא שיוך ליחידה'}
                        {SHOW_DEPARTMENTS ? (
                          <div>
                            <PersonDepartment department={row.department} officer={officer} />
                          </div>
                        ) : null}
                      </>
                    ) : null}
                  </td>
                ) : null}
                {showDepartment ? (
                  <td>
                    <PersonDepartment department={row.department} officer={officer} />
                  </td>
                ) : null}
                <td>
                  <div className="ppl-roles">
                    {row.isSuperAdmin ? <Chip tone="info">מנהל מערכת</Chip> : null}
                    {row.grants.map((grant) => {
                      const chip = grantChip(grant, typeName);
                      return (
                        <Chip key={grant.role} tone={grant.role === 'admin' ? 'hold' : 'acc'} title={chip.title}>
                          {chip.label}
                        </Chip>
                      );
                    })}
                    {!row.isSuperAdmin && row.grants.length === 0 ? <span className="muted small">ללא תפקיד</span> : null}
                  </div>
                </td>
                <td className="ppl-act">
                  <Button
                    size="sm"
                    aria-label={`הרשאות של ${label}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      onOpen(row);
                    }}
                  >
                    הרשאות
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
