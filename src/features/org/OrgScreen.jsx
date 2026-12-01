'use client';

import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chips';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState, ErrorNotice, Loading, Notice } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { ApiError } from '@/lib/api/client';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useConfirm, useToast } from '@/providers/UiProvider';

import { BookingTypesDialog } from './BookingTypesDialog';
import { DepartmentsCard } from './DepartmentsCard';
import { BASE_UNIT_ID, isUnnamed, UNIT_BASE_LOCKED, UNIT_HAS_DEPARTMENTS_LOCKED, UNIT_HAS_USERS_LOCKED } from './rules';
import { UnitDialog } from './UnitDialog';
import { useAfterOrgChange } from './useAfterOrgChange';
import './org.css';

/**
 * Units and departments (super admin). The unit letter is all the mobile app knows; of the departments, the six shared
 * ones (`is_shared`) are a contract with it and anything added here is internal - see `DepartmentsCard`. Each unit is
 * wired to the booking types its people may open (live), each department to a shown-only subset of its unit's.
 */
export function OrgScreen() {
  const toast = useToast();
  const confirm = useConfirm();
  const afterChange = useAfterOrgChange();
  const org = useQuery({ queryKey: keys.org, queryFn: ({ signal }) => orgApi.list(signal) });

  const [pickedId, setPickedId] = useState(null);
  const [unitDialog, setUnitDialog] = useState(null);
  const [typesFor, setTypesFor] = useState(null); // the unit whose booking types are being edited
  const [actionError, setActionError] = useState('');

  const units = org.data ?? [];
  const selected = units.find((unit) => unit.id === pickedId) ?? units[0] ?? null;

  const pick = (id) => setPickedId(id);

  const archive = useMutation({
    mutationFn: (unit) => orgApi.archiveUnit(unit.id),
    onSuccess: async (result) => {
      setActionError('');
      toast(result?.message || 'היחידה נמחקה.', 'ok');
      await afterChange();
    },
    onError: async (e) => {
      const apiError = e instanceof ApiError ? e : new ApiError(0, 'הפעולה נכשלה.');
      // 409 (people / active departments) also means the counts shown may be stale; the server's message has the live ones
      setActionError(apiError.message);
      if (apiError.stale) await afterChange();
    },
  });

  async function askArchive(unit) {
    setActionError('');
    const ok = await confirm({
      title: `למחוק את היחידה ${unit.name}?`,
      body: 'היחידה תועבר לארכיון ולא תוצג יותר במערכת. את האות שלה לא ניתן יהיה להקצות מחדש.',
      confirmLabel: 'מחיקה',
      cancelLabel: 'ביטול',
      tone: 'danger',
    });
    if (ok) archive.mutate(unit);
  }

  /** Why the archive button is closed for this unit, or null when it may be pressed. */
  function archiveLock(unit) {
    if (unit.id === BASE_UNIT_ID) return UNIT_BASE_LOCKED;
    if (unit.users > 0) return UNIT_HAS_USERS_LOCKED;
    if ((unit.departments ?? []).some((department) => department.is_active)) return UNIT_HAS_DEPARTMENTS_LOCKED;
    return null;
  }

  const unitColumns = [
    { id: 'code', header: 'אות (מוצגת באפליקציה)', sortValue: (unit) => unit.code, cell: (unit) => <span className="code">{unit.code}</span> },
    {
      id: 'name',
      header: 'שם היחידה (פנימי)',
      sortValue: (unit) => (isUnnamed(unit) ? '' : unit.name),
      cell: (unit) => (
        <span className="org-name">
          <button type="button" className="org-pick" aria-current={unit.id === selected?.id ? 'true' : undefined} onClick={() => pick(unit.id)}>
            {unit.name}
          </button>
          {isUnnamed(unit) ? <Chip tone="warn">טרם הוגדר שם</Chip> : null}
        </span>
      ),
    },
    ...(SHOW_DEPARTMENTS
      ? [{ id: 'departments', header: 'מחלקות', className: 'num', sortValue: (unit) => unit.departments.filter((department) => department.is_active).length, cell: (unit) => unit.departments.filter((department) => department.is_active).length }]
      : []),
    { id: 'users', header: 'משתמשים', className: 'num', sortValue: (unit) => unit.users, cell: (unit) => unit.users },
    {
      id: 'actions',
      header: <span className="sr">פעולות</span>,
      className: 'org-act',
      cell: (unit) => {
        const lock = archiveLock(unit);
        return (
          <>
            <Button
              size="sm"
              icon="edit" data-tip="עריכה"
              aria-label={`עריכת היחידה ${unit.name}`}
              onClick={(event) => {
                event.stopPropagation();
                setUnitDialog({ unit });
              }}
            />
            <Button
              size="sm"
              icon="list" data-tip="סוגי קריאות"
              aria-label={`סוגי הקריאות של היחידה ${unit.name}`}
              onClick={(event) => {
                event.stopPropagation();
                setTypesFor(unit);
              }}
            />
            <Button
              size="sm"
              variant="danger"
              icon="trash"
              loading={archive.isPending && archive.variables?.id === unit.id}
              disabled={Boolean(lock) || archive.isPending}
              data-tip={lock ?? 'מחיקה והעברה לארכיון'}
              aria-label={`מחיקת היחידה ${unit.name}`}
              onClick={(event) => {
                event.stopPropagation();
                void askArchive(unit);
              }}
            />
          </>
        );
      },
    },
  ];

  return (
    <div>
      <PageHead hideTitle title={SHOW_DEPARTMENTS ? 'יחידות ומחלקות' : 'יחידות'} />

      <Card
        title="יחידות"
        hint={SHOW_DEPARTMENTS ? 'לחיצה על יחידה מציגה את המחלקות שלה' : undefined}
        tools={
          <Button size="sm" variant="primary" icon="plus" aria-label="יחידה חדשה" data-tip="יחידה חדשה" onClick={() => setUnitDialog({ unit: null })} />
        }
      >
        {actionError ? (
          <CardBody>
            <Notice tone="bad">{actionError}</Notice>
          </CardBody>
        ) : null}
        {org.isPending ? (
          <CardBody>
            <Loading rows={4} />
          </CardBody>
        ) : org.isError ? (
          <CardBody>
            <ErrorNotice error={org.error} onRetry={() => void org.refetch()} />
          </CardBody>
        ) : units.length ? (
          <DataTable
            label="יחידות"
            columns={unitColumns}
            rows={units}
            rowKey={(unit) => unit.id}
            // mouse shortcut; the name inside is the keyboard path
            rowProps={SHOW_DEPARTMENTS ? (unit) => ({ className: 'clk', onClick: () => pick(unit.id) }) : undefined}
          />
        ) : (
          <EmptyState title="אין יחידות">אפשר להוסיף יחידה חדשה.</EmptyState>
        )}
      </Card>

      {SHOW_DEPARTMENTS && selected ? <DepartmentsCard unit={selected} /> : null}

      {unitDialog ? <UnitDialog unit={unitDialog.unit} units={units} onClose={() => setUnitDialog(null)} onSaved={pick} /> : null}
      {typesFor ? <BookingTypesDialog unit={typesFor} onClose={() => setTypesFor(null)} /> : null}
    </div>
  );
}
