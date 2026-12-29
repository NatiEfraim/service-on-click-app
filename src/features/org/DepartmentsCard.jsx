'use client';

import { useState } from 'react';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { AnimatedText } from '@/components/ui/AnimatedText';
import { Button } from '@/components/ui/Button';
import { Card, CardNotice } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chips';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/Feedback';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { useSwapOut } from '@/components/ui/useSwapOut';
import { orgApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { BookingTypesDialog } from './BookingTypesDialog';
import { DepartmentDialog } from './DepartmentDialog';
import { UnitBadge } from './UnitBadge';
import { DEPARTMENTS_HINT, HAS_USERS_LOCKED, NO_ACTIVE_DEPARTMENT_TIP, NO_APPLICATION_NAME, SHARED_LOCKED } from './rules';
import { useAfterOrgChange } from './useAfterOrgChange';
import './org.css';

export function DepartmentsCard({ unit }) {
  const afterChange = useAfterOrgChange();
  const { shown, shownKey, out } = useSwapOut(unit, (value) => value.id);
  const [dialog, setDialog] = useState(null);
  const [typesFor, setTypesFor] = useState(null);
  const [actionError, setActionError] = useState('');

  const change = useSaveMutation({
    mutationFn: ({ department, archive }) => (archive ? orgApi.archiveDepartment(department.id) : orgApi.updateDepartment(department.id, { is_active: true })),
    success: (result, { archive }) => result?.message || (archive ? 'המחלקה הושבתה.' : 'המחלקה הופעלה.'),
    reload: afterChange,
    onSaved: () => setActionError(''),
    inlineErrors: true,
    failText: 'הפעולה נכשלה.',
    onFailed: (apiError) => setActionError(apiError.message),
  });

  const busyId = change.isPending ? change.variables?.department.id : null;

  const columns = [
    {
      id: 'name',
      header: 'שם המחלקה (פנימי)',
      sortValue: (department) => department.name,
      cell: (department) => (
        <span className="org-name">
          <b>{department.name}</b>
          {awaitsExport(department.is_exported) ? <PendingExportTag /> : null}
        </span>
      ),
    },
    {
      id: 'application',
      header: 'שם באפליקציה',
      sortValue: (department) => department.application_id,
      cell: (department) => (
        <span>
          {department.application_name ?? <Chip tone="warn">{NO_APPLICATION_NAME}</Chip>} <span className="muted ltr">#{department.application_id}</span>
        </span>
      ),
    },
    { id: 'users', header: 'משתמשים', className: 'mid', sortValue: (department) => department.users, cell: (department) => department.users },
    {
      id: 'state',
      header: 'מצב',
      className: 'mid',
      sortValue: (department) => (department.is_active ? 0 : 1),
      cell: (department) => (department.is_active ? <Chip tone="ok">פעילה</Chip> : <Chip>מושבתת</Chip>),
    },
    {
      id: 'actions',
      header: <span className="sr">פעולות</span>,
      className: 'org-act',
      cell: (department) => {
        const hasUsers = department.is_active && department.users > 0;
        const stateTip = department.is_shared ? SHARED_LOCKED : hasUsers ? HAS_USERS_LOCKED : undefined;
        return (
          <>
            <Button
              size="sm"
              icon="edit"
              data-tip="עריכה"
              aria-label={`עריכת המחלקה ${department.name}`}
              onClick={() => setDialog({ department })}
            />
            <Button
              size="sm"
              icon="list"
              data-tip="סוגי קריאות"
              aria-label={`סוגי הקריאות של המחלקה ${department.name}`}
              onClick={() => setTypesFor(department)}
            />
            <Button
              size="sm"
              variant={department.is_active ? 'danger' : 'default'}
              icon={department.is_active ? 'trash' : undefined}
              loading={busyId === department.id}
              disabled={(change.isPending && busyId !== department.id) || department.is_shared || hasUsers}
              data-tip={stateTip ?? (department.is_active ? 'השבתה והעברה לארכיון. המחלקה תסומן כמחוקה בקובץ היחידות בסנכרון הבא.' : undefined)}
              aria-label={`${department.is_active ? 'השבתת' : 'הפעלת'} המחלקה ${department.name}`}
              onClick={() => {
                setActionError('');
                change.mutate({ department, archive: department.is_active });
              }}
            >
              {department.is_active ? null : 'הפעלה'}
            </Button>
          </>
        );
      },
    },
  ];

  return (
    <>
      <Card
        spaced
        aria-label={`מחלקות ביחידה ${unit.name}`}
        title={
          <span className="org-dept-title">
            <span>מחלקות ביחידה</span>
            <UnitBadge key={shownKey} code={shown.code} selected className={`swap-fade${out ? ' out' : ''}`} />
            <AnimatedText>{shown.name}</AnimatedText>
          </span>
        }
        hint={DEPARTMENTS_HINT}
        tools={
          <Button size="sm" variant="primary" icon="plus" aria-label="מחלקה חדשה" data-tip="מחלקה חדשה" onClick={() => setDialog({ department: null })} />
        }
      >
        <CardNotice>{actionError}</CardNotice>
        <SmoothSize>
          <div key={shownKey} className={`swap-fade${out ? ' out' : ''}`} inert={out || undefined}>
            <DataTable
              label={`מחלקות ביחידה ${shown.name}`}
              columns={columns}
              rows={shown.departments ?? []}
              rowKey={(department) => department.id}
              empty={
                <EmptyState title="אין מחלקות ביחידה זו">
                  {NO_ACTIVE_DEPARTMENT_TIP}
                  <div style={{ marginTop: 10 }}>
                    <Button size="sm" variant="primary" icon="plus" onClick={() => setDialog({ department: null })}>מחלקה חדשה</Button>
                  </div>
                </EmptyState>
              }
            />
          </div>
        </SmoothSize>
      </Card>

      {dialog ? <DepartmentDialog unit={unit} department={dialog.department} onClose={() => setDialog(null)} /> : null}
      {typesFor ? <BookingTypesDialog unit={unit} department={typesFor} onClose={() => setTypesFor(null)} /> : null}
    </>
  );
}
