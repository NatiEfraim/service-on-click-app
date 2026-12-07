'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chips';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState, Notice } from '@/components/ui/Feedback';
import { ApiError } from '@/lib/api/client';
import { orgApi } from '@/lib/api/endpoints';
import { useToast } from '@/providers/UiProvider';
import { BookingTypesDialog } from './BookingTypesDialog';
import { DepartmentDialog } from './DepartmentDialog';
import { DEPARTMENTS_HINT, HAS_USERS_LOCKED, SHARED_BADGE, SHARED_LOCKED, SHARED_TIP } from './rules';
import { useAfterOrgChange } from './useAfterOrgChange';
import './org.css';

export function DepartmentsCard({ unit }) {
  const toast = useToast();
  const afterChange = useAfterOrgChange();
  const [dialog, setDialog] = useState(null);
  const [typesFor, setTypesFor] = useState(null);
  const [actionError, setActionError] = useState('');

  const change = useMutation({
    mutationFn: ({ department, archive }) => (archive ? orgApi.archiveDepartment(department.id) : orgApi.updateDepartment(department.id, { is_active: true })),
    onSuccess: async (result, { archive }) => {
      setActionError('');
      toast(result?.message || (archive ? 'המחלקה הושבתה.' : 'המחלקה הופעלה.'), 'ok');
      await afterChange();
    },
    onError: async (e) => {
      const apiError = e instanceof ApiError ? e : new ApiError(0, 'הפעולה נכשלה.');
      setActionError(apiError.message);
      if (apiError.stale) await afterChange();
    },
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
          {department.is_active && !department.code_name?.trim() ? <Chip tone="warn" title="למחלקה אין קוד שם - היא תישלח לאפליקציה בלי קוד.">ללא קוד</Chip> : null}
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
              data-tip={stateTip ?? (department.is_active ? 'השבתה והעברה לארכיון. המחלקה תוסר מקובץ היחידות בסנכרון הבא.' : undefined)}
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
        {actionError ? (
          <CardBody>
            <Notice tone="bad">{actionError}</Notice>
          </CardBody>
        ) : null}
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
