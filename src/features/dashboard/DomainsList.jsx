'use client';

import { DomainIcon } from '@/components/booking/DomainBadge';
import { DataTable } from '@/components/ui/DataTable';

/**
 * Every domain of the person with its figures, the most open requests first: open (with a bar, to compare), overdue
 * (only where some domain has a handling target), closed, and all. A row picks its domain for the charts.
 */
export function DomainsList({ domains, typeName, onPick }) {
  const widest = Math.max(1, ...domains.map((domain) => domain.open));
  const withTargets = domains.some((domain) => domain.overdue !== null);

  const columns = [
    {
      id: 'domain',
      header: 'תחום',
      cell: (domain) => (
        <button type="button" className="lab" onClick={() => onPick(domain.booking_type_id)}>
          <DomainIcon bookingTypeId={domain.booking_type_id} />
          <span>{typeName(domain.booking_type_id)}</span>
        </button>
      ),
    },
    {
      id: 'open',
      header: 'פתוחות',
      cell: (domain) => (
        <div className="hd-open">
          <b>{domain.open}</b>
          <span className="mbar" aria-hidden="true">
            {domain.open ? <span className="fill" style={{ width: `${(domain.open / widest) * 100}%` }} /> : null}
          </span>
        </div>
      ),
    },
    withTargets && {
      id: 'overdue',
      header: 'חורגות',
      className: 'num',
      cell: (domain) => (domain.overdue === null ? <span className="muted">—</span> : domain.overdue ? <span className="bad-t">{domain.overdue}</span> : 0),
    },
    { id: 'closed', header: 'נסגרו', className: 'num', cell: (domain) => domain.closed },
    { id: 'total', header: 'סה"כ', className: 'num', cell: (domain) => domain.total },
  ].filter(Boolean);

  return (
    <DataTable
      scroll
      className="home-domains"
      label="כל התחומים: קריאות פתוחות, קריאות שנסגרו וסך הכול"
      columns={columns}
      rows={domains}
      rowKey={(domain) => domain.booking_type_id}
      rowProps={(domain) => ({
        className: 'clk',
        // the name is a button of its own (for the keyboard), so a click on it is not counted twice
        onClick: (event) => event.target.closest('button') || onPick(domain.booking_type_id),
      })}
    />
  );
}
