'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardNotice } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chips';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/Feedback';
import { orgApi } from '@/lib/api/endpoints';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { BookingTypesDialog } from './BookingTypesDialog';
import { DepartmentDialog } from './DepartmentDialog';
import { DEPARTMENTS_HINT, HAS_USERS_LOCKED, NO_APPLICATION_NAME, SHARED_BADGE, SHARED_LOCKED, SHARED_TIP } from './rules';
import { useAfterOrgChange } from './useAfterOrgChange';
import './org.css';

export function DepartmentsCard({ unit }) {
  const afterChange = useAfterOrgChange();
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
      header: 'שם המחלקה',
      sortValue: (department) => department.name,
      cell: (department) => (
        <span className="org-name">
          <b>{department.name}</b>
          {department.is_shared ? <Chip tone="info" title={SHARED_TIP}>{SHARED_BADGE}</Chip> : null}
        </span>
      ),
    },
    {
      id: 'application',
      header: 'באפליקציה',
      sortValue: (department) => department.application_id,
      cell: (department) => (
        <span>
          {department.application_name ?? <Chip tone="warn">{NO_APPLICATION_NAME}</Chip>} <span className="muted ltr">#{department.application_id}</span>
        </span>
      ),
    },
    { id: 'users', header: 'משתמשים', className: 'num', sortValue: (department) => department.users, cell: (department) => department.users },
    {
      id: 'state',
      header: 'מצב',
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
              loading={busyId === department.id}
              disabled={(change.isPending && busyId !== department.id) || department.is_shared || hasUsers}
              data-tip={stateTip ?? (department.is_active ? 'השבתה והעברה לארכיון. המחלקה תסומן כמחוקה בקובץ היחידות בסנכרון הבא.' : undefined)}
              aria-label={`${department.is_active ? 'השבתת' : 'הפעלת'} המחלקה ${department.name}`}
              onClick={() => {
                setActionError('');
                change.mutate({ department, archive: department.is_active });
              }}
            >
              {department.is_active ? 'השבתה' : 'הפעלה'}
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
        title={`מחלקות ביחידה ${unit.name}`}
        hint={DEPARTMENTS_HINT}
        tools={
          <Button size="sm" variant="primary" icon="plus" aria-label="מחלקה חדשה" data-tip="מחלקה חדשה" onClick={() => setDialog({ department: null })} />
        }
      >
        <CardNotice>{actionError}</CardNotice>
        <DataTable
          label={`מחלקות ביחידה ${unit.name}`}
          columns={columns}
          rows={unit.departments ?? []}
          rowKey={(department) => department.id}
          empty={<EmptyState title="אין מחלקות ביחידה זו">אפשר להוסיף מחלקה חדשה.</EmptyState>}
        />
      </Card>

      {dialog ? <DepartmentDialog unit={unit} department={dialog.department} onClose={() => setDialog(null)} /> : null}
      {typesFor ? <BookingTypesDialog unit={unit} department={typesFor} onClose={() => setTypesFor(null)} /> : null}
    </>
  );
}
