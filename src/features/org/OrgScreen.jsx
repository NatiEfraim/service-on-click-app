'use client';

import { SHOW_DEPARTMENTS } from '@/lib/labels';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chips';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';

import { DepartmentsCard } from './DepartmentsCard';
import { isUnnamed } from './rules';
import { UnitDialog } from './UnitDialog';
import './org.css';

/**
 * Units and departments (super admin). The unit letter is all the mobile app knows; of the departments, the six shared
 * ones (`is_shared`) are a contract with it and anything added here is internal - see `DepartmentsCard`.
 */
export function OrgScreen() {
  const org = useQuery({ queryKey: keys.org, queryFn: ({ signal }) => orgApi.list(signal) });

  const [pickedId, setPickedId] = useState(null);
  const [unitDialog, setUnitDialog] = useState(null);

  const units = org.data ?? [];
  const selected = units.find((unit) => unit.id === pickedId) ?? units[0] ?? null;

  const pick = (id) => setPickedId(id);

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
      cell: (unit) => (
        <Button
          size="sm"
          icon="edit" data-tip="עריכה"
          aria-label={`עריכת היחידה ${unit.name}`}
          onClick={(event) => {
            event.stopPropagation();
            setUnitDialog({ unit });
          }}
         />
      ),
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
    </div>
  );
}
