'use client';

import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSetSearchParams } from '@/lib/useSetSearchParams';
import { Button } from '@/components/ui/Button';
import { Card, CardBody, CardNotice } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chips';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useSaveMutation } from '@/lib/useSaveMutation';
import { useConfirm } from '@/providers/UiProvider';

import { BookingTypesDialog } from './BookingTypesDialog';
import { DepartmentsCard } from './DepartmentsCard';
import { UnitBadge } from './UnitBadge';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { BASE_UNIT_ID, isUnnamed, UNIT_BASE_LOCKED, UNIT_HAS_DEPARTMENTS_LOCKED, UNIT_HAS_USERS_LOCKED } from './rules';
import { UnitDialog } from './UnitDialog';
import { useAfterOrgChange } from './useAfterOrgChange';
import './org.css';

export function OrgScreen() {
  const confirm = useConfirm();
  const afterChange = useAfterOrgChange();
  const org = useQuery({ queryKey: keys.org, queryFn: ({ signal }) => orgApi.list(signal) });

  const [pickedId, setPickedId] = useState(null);
  const [unitDialog, setUnitDialog] = useState(null);
  const [typesFor, setTypesFor] = useState(null);
  const [actionError, setActionError] = useState('');

  const units = org.data ?? [];
  // ?newUnit=<vatican_id> (from the Vatican sync screen) opens the create dialog prefilled with that Vatican unit.
  const newUnit = useSearchParams().get('newUnit');
  const setSearchParams = useSetSearchParams();
  useEffect(() => {
    if (!newUnit) return;
    setUnitDialog({ unit: null, vaticanId: newUnit });
    setSearchParams({ newUnit: null });
  }, [newUnit, setSearchParams]);
  const selected = units.find((unit) => unit.id === pickedId) ?? units[0] ?? null;

  const pick = (id) => setPickedId(id);

  const archive = useSaveMutation({
    mutationFn: (unit) => orgApi.archiveUnit(unit.id),
    success: (result) => result?.message || 'היחידה נמחקה.',
    reload: afterChange,
    onSaved: () => setActionError(''),
    inlineErrors: true,
    failText: 'הפעולה נכשלה.',
    onFailed: (apiError) => setActionError(apiError.message),
  });

  async function askArchive(unit) {
    setActionError('');
    const ok = await confirm({
      title: `למחוק את היחידה ${unit.name}?`,
      body: 'היחידה תועבר לארכיון ולא תוצג יותר במערכת, ותסומן כמחוקה בקובץ היחידות בסנכרון הבא. את האות שלה לא ניתן יהיה להקצות מחדש.',
      confirmLabel: 'מחיקה',
      cancelLabel: 'ביטול',
      tone: 'danger',
    });
    if (ok) archive.mutate(unit);
  }

  function archiveLock(unit) {
    if (unit.id === BASE_UNIT_ID) return UNIT_BASE_LOCKED;
    if (unit.users > 0) return UNIT_HAS_USERS_LOCKED;
    if ((unit.departments ?? []).some((department) => department.is_active)) return UNIT_HAS_DEPARTMENTS_LOCKED;
    return null;
  }

  const unitColumns = [
    { id: 'code', header: 'אות', sortValue: (unit) => unit.code, cell: (unit) => <UnitBadge code={unit.code} selected={SHOW_DEPARTMENTS && unit.id === selected?.id} /> },
    {
      id: 'application',
      header: 'באפליקציה',
      sortValue: (unit) => unit.application_id,
      cell: (unit) => <span>{unit.application_name} <span className="muted ltr">#{unit.application_id}</span></span>,
    },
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
          {awaitsExport(unit.is_exported) ? <PendingExportTag /> : null}
        </span>
      ),
    },
    ...(SHOW_DEPARTMENTS
      ? [{ id: 'departments', header: 'מחלקות', className: 'mid', sortValue: (unit) => unit.departments.filter((department) => department.is_active).length, cell: (unit) => unit.departments.filter((department) => department.is_active).length }]
      : []),
    { id: 'users', header: 'משתמשים', className: 'mid', sortValue: (unit) => unit.users, cell: (unit) => unit.users },
    {
      id: 'actions',
      header: 'פעולות',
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
          <Button size="sm" variant="primary" icon="plus" data-tour="org-new-unit" aria-label="יחידה חדשה" data-tip="יחידה חדשה" onClick={() => setUnitDialog({ unit: null })} />
        }
      >
        <CardNotice>{actionError}</CardNotice>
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
            rowProps={SHOW_DEPARTMENTS ? (unit) => ({ className: unit.id === selected?.id ? 'clk org-row-on' : 'clk', onClick: () => pick(unit.id) }) : undefined}
          />
        ) : (
          <EmptyState title="אין יחידות">אפשר להוסיף יחידה חדשה.</EmptyState>
        )}
      </Card>

      {SHOW_DEPARTMENTS && selected ? <DepartmentsCard unit={selected} /> : null}

      {unitDialog ? <UnitDialog unit={unitDialog.unit} units={units} vaticanId={unitDialog.vaticanId} onClose={() => setUnitDialog(null)} onSaved={pick} /> : null}
      {typesFor ? <BookingTypesDialog unit={typesFor} onClose={() => setTypesFor(null)} /> : null}
    </div>
  );
}
