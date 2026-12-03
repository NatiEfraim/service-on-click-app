'use client';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chips';
import { initials } from '@/lib/format';
import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { MOBILE_REACH_LABEL, MOBILE_REACH_TIP, mobileReachGap } from '@/lib/mobileSync';
import { useSession } from '@/providers/SessionProvider';
import { grantChip, holdsControlOfficer } from './permissions';

const OFFICER_TIP = 'רמ"ד תו"ב - המחלקה קובעת אילו בקשות הוא רואה';
const OFFICER_MISSING = 'רמ"ד תו"ב חייב להיות משויך למחלקה';
const NO_DEPARTMENT = 'טרם שוייך למחלקה';
const NO_UNIT = 'ללא שיוך ליחידה';

function PersonDepartment({ department, officer }) {
  const name = department ? department.name ?? 'מחלקה' : null;
  if (!officer) return <span className="small muted">{name ?? NO_DEPARTMENT}</span>;
  return name ? (
    <Chip tone="acc" title={OFFICER_TIP}>
      {name}
    </Chip>
  ) : (
    <Chip tone="warn" title={OFFICER_MISSING}>
      {NO_DEPARTMENT}
    </Chip>
  );
}

export function PeopleTable({ rows, onOpen }) {
  const { typeName } = useSession();
  const showAffiliation = rows.some((row) => row.affiliation !== null);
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
            const reachGap = mobileReachGap(row);
            return (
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
                    {row.affiliation?.unitName ?? NO_UNIT}
                    {SHOW_DEPARTMENTS ? (
                      <div>
                        <PersonDepartment department={row.department} officer={officer} />
                      </div>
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
                    {reachGap ? (
                      <Chip tone="warn" title={MOBILE_REACH_TIP[reachGap]}>
                        {MOBILE_REACH_LABEL}
                      </Chip>
                    ) : null}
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
