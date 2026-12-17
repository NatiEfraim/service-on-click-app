'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo, useRef, useState } from 'react';
import { Card, CardBody } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chips';
import { awaitsExport, PendingExportTag } from '@/components/ui/PendingExportTag';
import { Seg } from '@/components/ui/Controls';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { SearchField } from '@/components/ui/SearchField';
import { useSwapOut } from '@/components/ui/useSwapOut';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useFitToWindow } from '@/lib/useFitToWindow';
import './org.css';

// The ranks come from Vatican every night (vatican:sync-ranks); view only.
const FILTERS = {
  all: () => true,
  people: (rank) => rank.users_count > 0,
};

const plain = (text) => String(text ?? '').replace(/["'״׳]/g, '').trim();

export function RanksScreen() {
  const ranks = useQuery({ queryKey: keys.ranks, queryFn: ({ signal }) => orgApi.ranks(signal) });
  const [filter, setFilter] = useState('all');
  // the card always reaches the window's bottom and the table scrolls inside it: switching filters never resizes the page
  const card = useRef(null);
  useFitToWindow(card, 320, true, { fill: true });
  const [query, setQuery] = useState('');
  const all = useMemo(() => ranks.data ?? [], [ranks.data]);
  const most = Math.max(1, ...all.map((rank) => rank.users_count));

  const rows = useMemo(() => {
    const wanted = plain(query);
    return all.filter((rank) => FILTERS[filter](rank) && (!wanted || plain(rank.name).includes(wanted)));
  }, [all, filter, query]);
  // a filter switch fades the old rows out, then the new ones in; search typing keeps the key, so it passes straight through
  const view = useMemo(() => ({ filter, rows }), [filter, rows]);
  const { shown, shownKey, out } = useSwapOut(view, (value) => value.filter);
  const fade = `swap-fade${out ? ' out' : ''}`;

  const options = [
    { value: 'all', label: 'הכל', count: all.length },
    { value: 'people', label: 'עם משתמשים', count: all.filter(FILTERS.people).length },
  ];

  const columns = [
    {
      id: 'name',
      header: 'דרגה',
      sortValue: (rank) => Number(rank.vatican_id),
      cell: (rank) => (
        <div className="rank-name">
          <span className="rank-title">
            {rank.name || <span className="muted">ללא שם</span>}
            {rank.is_active ? null : <Chip tone="warn" title="הדרגה כבר לא מופיעה ב-Vatican">לא פעילה</Chip>}
            {awaitsExport(rank.is_exported) ? <PendingExportTag feminine /> : null}
          </span>
          <span className="rank-sub">מזהה Vatican {rank.vatican_id}</span>
        </div>
      ),
    },
    {
      id: 'users',
      header: 'משתמשים',
      sortValue: (rank) => rank.users_count,
      cell: (rank) => (
        <div className="rank-people" aria-label={`${rank.users_count} משתמשים`}>
          <span className="rank-count">{rank.users_count}</span>
          <span className="mbar" aria-hidden="true">
            <span className="fill" style={{ inlineSize: `${(rank.users_count / most) * 100}%` }} />
          </span>
        </div>
      ),
    },
    { id: 'sap', header: 'SAP', className: 'num', sortValue: (rank) => Number(rank.sap_id ?? -1), cell: (rank) => (rank.sap_id ? <span className="rank-num">{rank.sap_id}</span> : <span className="muted">-</span>) },
    { id: 'application', header: 'מזהה באפליקציה', className: 'num', sortValue: (rank) => rank.application_id, cell: (rank) => <span className="rank-num">{rank.application_id}</span> },
  ];

  return (
    <div>
      <PageHead hideTitle title="דרגות" />

      <Card
        ref={card}
        className="rank-card fit-card"
        title="דרגות"
        hint="מגיע מ-Vatican ומתעדכן כל לילה ב-00:05. לצפייה בלבד."
        tools={<SearchField width={220} value={query} placeholder="חיפוש דרגה" aria-label="חיפוש דרגה לפי שם" onChange={setQuery} />}
      >
        {ranks.isPending ? (
          <CardBody>
            <Loading rows={8} />
          </CardBody>
        ) : ranks.isError ? (
          <CardBody>
            <ErrorNotice error={ranks.error} onRetry={() => void ranks.refetch()} />
          </CardBody>
        ) : all.length ? (
          <>
            <div className="rank-bar">
              <Seg label="סינון דרגות" options={options} value={filter} onChange={setFilter} />
            </div>
            <DataTable
              label="דרגות"
              className="rank-t"
              scroll
              columns={columns}
              rows={shown.rows}
              bodyKey={shownKey}
              bodyClassName={fade}
              rowKey={(rank) => rank.id}
              rowProps={(rank) => (rank.is_active ? {} : { className: 'rank-off' })}
              empty={<EmptyState title="לא נמצאו דרגות">{'אפשר לנקות את החיפוש או לבחור "הכל".'}</EmptyState>}
            />
          </>
        ) : (
          <EmptyState title="אין דרגות עדיין">רשימת הדרגות מ-Vatican מתעדכנת כל לילה ב-00:05.</EmptyState>
        )}
      </Card>
    </div>
  );
}
