'use client';

import { useMemo, useRef, useState } from 'react';
import { UnitScopeNote } from '@/components/layout/UnitScopeNote';
import { Button } from '@/components/ui/Button';
import { Seg } from '@/components/ui/Controls';
import { FadeIn } from '@/components/ui/FadeIn';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { SearchField } from '@/components/ui/SearchField';
import { useSmoothHeight } from '@/components/ui/SmoothSize';
import { useDebounced } from '@/lib/useDebounced';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { commandedUnitIds } from '@/lib/unitPermissions';
import { useUnitSelection } from '@/lib/useUnitSelection';
import { useSession } from '@/providers/SessionProvider';
import { NewUserDialog } from './NewUserDialog';
import { PeopleFilters } from './PeopleFilters';
import { PeopleTable } from './PeopleTable';
import { filtersWithin, NO_FILTERS, peopleParams } from './constants';
import { PermissionsDialog } from './PermissionsDialog';
import { UserDetailsDialog } from './UserDetailsDialog';
import { campHoldersOnly, campUsersOnly, INACTIVE_TAB, managerScope, PAGE_SIZE, totalText } from './people';
import { usePeopleInfinite, useRoleHolders } from './queries';
import { LOAD_AHEAD_PX } from '@/features/queue/constants';
import { matchesSearch, parseSearch } from './search';
import './people.css';
import { useInfiniteScroll } from '@/lib/useInfiniteScroll';
import { ListEnd } from '@/components/ui/ListEnd';

export function UsersScreen() {
  const { me, catalog } = useSession();
  const { selected, includes, select, reset } = useUnitSelection();
  const [tab, setTab] = useState('holders');
  const [text, setText] = useState('');
  const [creating, setCreating] = useState(false);
  const [permissionsFor, setPermissionsFor] = useState(null);
  const [detailsFor, setDetailsFor] = useState(null);

  const typed = useMemo(() => parseSearch(text), [text]);
  const settledText = useDebounced(text, 300);
  const settled = useMemo(() => parseSearch(settledText), [settledText]);

  const [picked, setFilters] = useState(NO_FILTERS);
  const filters = useMemo(() => filtersWithin(picked, selected, catalog.departments), [picked, selected, catalog]);
  // anyone but the super admin gets the people of their own unit and of those they command: without one chosen there is nobody to list
  const unitsLeftOut = !me.is_super_admin && ![me.user.unit_id, ...commandedUnitIds(me)].some(includes);
  const searching = settled.kind !== 'invalid' && !unitsLeftOut;
  const params = useMemo(() => peopleParams(filters), [filters]);
  const filtering = Boolean(filters.role || filters.unit || filters.department);
  const filtered = Boolean(text.trim()) || filtering;

  const holders = useRoleHolders(tab === 'holders' && searching, settled.query, params);
  const everyone = usePeopleInfinite(settled.query, tab === 'all' && searching, { filters: params });
  const inactivePeople = usePeopleInfinite(settled.query, tab === 'inactive' && me.is_super_admin && searching, { inactive: true, filters: params });
  const listing = tab === 'inactive' ? inactivePeople : everyone;
  const inactiveTab = tab === 'inactive';

  const shownHolders = useMemo(() => (holders.data ? (me.is_super_admin ? holders.data : campHoldersOnly(holders.data, managerScope(me))) : null), [holders.data, me]);
  const holderRows = useMemo(() => (shownHolders ?? []).filter((person) => matchesSearch(person, typed)), [shownHolders, typed]);
  const allRows = useMemo(() => (listing.data ? (me.is_super_admin ? listing.data.rows : campUsersOnly(listing.data.rows, managerScope(me))) : []), [listing.data, me]);

  const card = useRef(null);
  useFitToWindow(card);
  const bodyState = unitsLeftOut ? 'left-out' : tab === 'holders' ? (holders.isPending ? 'loading' : `holders:${holderRows.length}`) : listing.isPending ? 'loading' : `${tab}:${allRows.length ? 'rows' : 'empty'}`;
  useSmoothHeight(card, `${tab}|${bodyState}`);

  const scroller = useRef(null);
  const sentinel = useRef(null);
  const listQuery = tab === 'holders' ? holders : listing;
  const { hasNextPage, isFetchingNextPage } = listQuery;
  useInfiniteScroll({ sentinel, scroller, query: listQuery, ahead: LOAD_AHEAD_PX, remountKey: tab });

  const targetOf = (row) => ({ uuid: row.uuid, unitId: row.unitId, name: row.name, personalNumber: row.personalNumber, personalId: row.personalId, isDeleted: row.isDeleted === true });
  const openPermissions = (row) => setPermissionsFor(targetOf(row));
  const openDetails = (row) => setDetailsFor(targetOf(row));

  const count = tab === 'holders'
    ? totalText(holders.isSuccess ? holderRows.length : null, 'בעל תפקיד', 'בעלי תפקידים')
    : inactiveTab
      ? totalText(listing.data?.total, 'משתמש לא פעיל', 'משתמשים לא פעילים')
      : totalText(listing.data?.total, 'משתמש', 'משתמשים');

  const tabs = [
    { value: 'holders', label: 'בעלי תפקידים', count: filtered || holders.hasNextPage ? undefined : shownHolders?.length },
    { value: 'all', label: 'כל המשתמשים' },
    ...(me.is_super_admin ? [{ value: 'inactive', label: INACTIVE_TAB.label }] : []),
  ];

  return (
    <div>
      <PageHead hideTitle title="משתמשים והרשאות" />

      <section ref={card} className="card fit-card">
        <div className="toolbar">
          <Seg label="תצוגה" value={tab} onChange={setTab} options={tabs} />
          <SearchField width={260} value={text} placeholder="שם או מספר אישי" aria-label="חיפוש לפי שם או מספר אישי" autoComplete="off" onChange={setText} />
          <PeopleFilters filters={filters} onChange={setFilters} />
          <span className="grow" />
          <span className="ppl-count" aria-live="polite">
            {unitsLeftOut ? null : count}
          </span>
          {me.is_super_admin ? (
            <Button size="sm" variant="primary" icon="plus" data-tour="new-user" onClick={() => setCreating(true)}>
              משתמש חדש
            </Button>
          ) : null}
        </div>

        {inactiveTab ? <p className="ppl-tab-note">{INACTIVE_TAB.note}</p> : null}

        <FadeIn key={tab} className="fit-fill">
        {unitsLeftOut ? (
          <EmptyState title="היחידות שבניהולך אינן בין היחידות שנבחרו">
            במסך הזה מוצגים רק אנשים מהיחידות שבניהולך, והאתר מסונן כרגע ליחידות אחרות.
            <div style={{ marginTop: 10, display: 'flex', gap: 8, justifyContent: 'center' }}>
              <Button size="sm" onClick={() => select([...selected, me.user.unit_id])}>
                הוספת היחידה שלי
              </Button>
              <Button size="sm" variant="ghost" onClick={reset}>
                הצגת כל היחידות
              </Button>
            </div>
          </EmptyState>
        ) : settled.kind === 'invalid' ? (
          <EmptyState title="החיפוש אינו תקין">{settled.message}</EmptyState>
        ) : tab === 'holders' ? (
          holders.isPending ? (
            <div className="card-body">
              <Loading rows={6} />
            </div>
          ) : holders.isError ? (
            <div className="card-body">
              <ErrorNotice error={holders.error} onRetry={() => void holders.refetch()} />
            </div>
          ) : holderRows.length ? (
            <PeopleTable
              scroll
              scrollRef={scroller}
              rows={holderRows}
              onOpen={openPermissions}
              onDetails={openDetails}
              footer={<ListEnd sentinel={sentinel} loadingMore={isFetchingNextPage} hasMore={hasNextPage} />}
            />
          ) : filtered ? (
            <EmptyState title="לא נמצאו בעלי תפקידים">
              {typed.message ?? 'אפשר לשנות את החיפוש או הסינון, או לחפש בכל המשתמשים.'}
              <div style={{ marginTop: 10 }}>
                <Button size="sm" onClick={() => setTab('all')}>
                  חיפוש בכל המשתמשים
                </Button>
              </div>
              <UnitScopeNote />
            </EmptyState>
          ) : (
            <EmptyState title="אין עדיין בעלי תפקידים">אפשר לשבץ תפקיד לכל משתמש דרך &quot;כל המשתמשים&quot;.<UnitScopeNote /></EmptyState>
          )
        ) : listing.isPending ? (
          <div className="card-body">
            <Loading rows={6} />
          </div>
        ) : listing.isError ? (
          <div className="card-body">
            <ErrorNotice error={listing.error} onRetry={() => void listing.refetch()} />
          </div>
        ) : (
          <div className={`fit-fill${listing.isPlaceholderData ? ' is-stale' : ''}`}>
            {allRows.length ? (
              <PeopleTable
                scroll
                scrollRef={scroller}
                rows={allRows}
                onOpen={openPermissions}
                onDetails={openDetails}
                footer={
                  <ListEnd sentinel={sentinel} loadingMore={isFetchingNextPage} hasMore={hasNextPage}>
                    {allRows.length > PAGE_SIZE ? `הוצגו כל ${allRows.length} ${inactiveTab ? 'המשתמשים הלא פעילים' : 'המשתמשים'}.` : null}
                  </ListEnd>
                }
              />
            ) : inactiveTab && !settled.query && !filtering ? (
              <EmptyState title={INACTIVE_TAB.emptyTitle}>{INACTIVE_TAB.emptyText}<UnitScopeNote /></EmptyState>
            ) : (
              <EmptyState title={inactiveTab ? 'לא נמצאו משתמשים לא פעילים' : 'לא נמצאו משתמשים'}>אפשר לנסות שם אחר או מספר אישי אחר.<UnitScopeNote /></EmptyState>
            )}
          </div>
        )}
        </FadeIn>
      </section>

      {creating && me.is_super_admin ? (
        <NewUserDialog
          onClose={() => setCreating(false)}
          onCreated={(user) => {
            setTab('all');
            setFilters(NO_FILTERS);
            setText(user.personal_number ?? '');
          }}
        />
      ) : null}
      {detailsFor ? <UserDetailsDialog key={detailsFor.uuid} target={detailsFor} onClose={() => setDetailsFor(null)} /> : null}
      {permissionsFor ? (
        <PermissionsDialog
          key={permissionsFor.uuid}
          target={permissionsFor}
          onClose={() => setPermissionsFor(null)}
          onOpenDetails={() => {
            setPermissionsFor(null);
            setDetailsFor(permissionsFor);
          }}
        />
      ) : null}
    </div>
  );
}
