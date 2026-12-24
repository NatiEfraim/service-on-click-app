'use client';

import { Button } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chips';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { DataTable } from '@/components/ui/DataTable';
import { initials } from '@/lib/format';
import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { MOBILE_REACH_LABEL, MOBILE_REACH_TIP, mobileReachGap } from '@/lib/mobileSync';
import { useSession } from '@/providers/SessionProvider';
import { INACTIVE_LABEL, INACTIVE_PERMISSIONS_TIP, INACTIVE_TIP } from './people';
import { grantChip, holdsControlOfficer } from './permissions';

const OFFICER_TIP = 'רמ"ד תו"ב - המחלקה קובעת אילו בקשות הוא רואה';
const OFFICER_MISSING = 'רמ"ד תו"ב חייב להיות משויך למחלקה';
const NO_DEPARTMENT = 'טרם שוייך למחלקה';
const NO_UNIT = 'ללא שיוך ליחידה';
const SEEN_ONLY = 'מנהל מערכת - צפייה בלבד. לא ניתן לעדכן אותו או לשנות את התפקידים וההרשאות שלו';

function PersonDepartment({ department, officer }) {
  if (department) {
    return (
      <Chip tone="acc" title={officer ? OFFICER_TIP : undefined}>
        {department.name ?? 'מחלקה'}
      </Chip>
    );
  }
  return (
    <Chip tone={officer ? 'warn' : ''} title={officer ? OFFICER_MISSING : undefined}>
      {NO_DEPARTMENT}
    </Chip>
  );
}

export function PeopleTable({ rows, onOpen, onDetails, ...tableProps }) {
  const { typeName } = useSession();
  const showAffiliation = rows.some((row) => row.affiliation !== null);
  const showDepartment = SHOW_DEPARTMENTS && !showAffiliation && rows.some((row) => row.department !== undefined);

  const labelOf = (row) => row.name ?? `ת״ז ${row.personalId ?? ''}`.trim();
  const columns = [
    {
      id: 'user',
      header: 'משתמש',
      cell: (row) => (
        <div className="ppl-user">
          <span className="avatar" aria-hidden="true">
            {initials(row.name) || '?'}
          </span>
          <div>
            <b className={row.name ? undefined : 'nameless'}>{row.name ?? 'ללא שם'}</b>
            {row.isDeleted ? (
              <Chip tone="bad" title={INACTIVE_TIP}>
                {INACTIVE_LABEL}
              </Chip>
            ) : null}
            {awaitsExport(row.exportedRole) ? <PendingExportTag /> : null}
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
      ),
    },
    showAffiliation && {
      id: 'affiliation',
      header: SHOW_DEPARTMENTS ? 'יחידה ומחלקה' : 'יחידה',
      cell: (row) => (
        <>
          {row.affiliation?.unitName ?? NO_UNIT}
          {SHOW_DEPARTMENTS ? (
            <div>
              <PersonDepartment department={row.department} officer={holdsControlOfficer(row.grants)} />
            </div>
          ) : null}
        </>
      ),
    },
    showDepartment && { id: 'department', header: 'מחלקה', cell: (row) => <PersonDepartment department={row.department} officer={holdsControlOfficer(row.grants)} /> },
    {
      id: 'roles',
      header: 'תפקידים לפי תחום',
      cell: (row) => {
        const reachGap = mobileReachGap(row);
        return (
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
        );
      },
    },
    {
      id: 'actions',
      header: <span className="sr">פעולות</span>,
      cellClassName: 'ppl-act',
      cell: (row) => (
        <>
          <Button
            size="sm"
            aria-label={`פרטים של ${labelOf(row)}`}
            onClick={(event) => {
              event.stopPropagation();
              onDetails(row);
            }}
          >
            פרטים
          </Button>
          <Button
            size="sm"
            aria-label={`הרשאות של ${labelOf(row)}`}
            disabled={!row.canManage}
            data-tip={row.canManage ? undefined : row.isDeleted ? INACTIVE_PERMISSIONS_TIP : SEEN_ONLY}
            onClick={(event) => {
              event.stopPropagation();
              onOpen(row);
            }}
          >
            הרשאות
          </Button>
        </>
      ),
    },
  ].filter(Boolean);

  return <DataTable {...tableProps} columns={columns} rows={rows} rowKey={(row) => row.uuid} rowProps={(row) => ({ className: 'clk', onClick: () => (row.canManage ? onOpen(row) : onDetails(row)) })} />;
}
