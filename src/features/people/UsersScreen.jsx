'use client';

import { useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Seg } from '@/components/ui/Controls';
import { FadeIn } from '@/components/ui/FadeIn';
import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { PageHead } from '@/components/ui/PageHead';
import { SearchField } from '@/components/ui/SearchField';
import { useSmoothHeight } from '@/components/ui/SmoothSize';
import { useDebounced } from '@/lib/useDebounced';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { useSession } from '@/providers/SessionProvider';
import { NewUserDialog } from './NewUserDialog';
import { PeopleFilters } from './PeopleFilters';
import { PeopleTable } from './PeopleTable';
import { NO_FILTERS, peopleParams } from './constants';
import { PermissionsDialog } from './PermissionsDialog';
import { UserDetailsDialog } from './UserDetailsDialog';
import { campHoldersOnly, campUsersOnly, managerScope, PAGE_SIZE, totalText } from './people';
import { usePeopleInfinite, useRoleHolders } from './queries';
import { LOAD_AHEAD_PX } from '@/features/queue/constants';
import { parseSearch } from './search';
import './people.css';
import { useInfiniteScroll } from '@/lib/useInfiniteScroll';
import { ListEnd } from '@/components/ui/ListEnd';

export function UsersScreen() {
  const { me } = useSession();
  const [tab, setTab] = useState('holders');
  const [text, setText] = useState('');
  const [creating, setCreating] = useState(false);
  const [permissionsFor, setPermissionsFor] = useState(null);
  const [detailsFor, setDetailsFor] = useState(null);

  const typed = useMemo(() => parseSearch(text), [text]);
  const settledText = useDebounced(text, 300);
  const settled = useMemo(() => parseSearch(settledText), [settledText]);

  const [filters, setFilters] = useState(NO_FILTERS);
  const params = useMemo(() => peopleParams(filters), [filters]);
  const filtered = Boolean(text.trim() || filters.role || filters.unit || filters.department);

  const holders = useRoleHolders(tab === 'holders' && settled.kind !== 'invalid', settled.query, params);
  const everyone = usePeopleInfinite(settled.query, tab === 'all' && settled.kind !== 'invalid', params);

  const shownHolders = useMemo(() => (holders.data ? (me.is_super_admin ? holders.data : campHoldersOnly(holders.data, managerScope(me))) : null), [holders.data, me]);
  const holderRows = shownHolders ?? [];
  const allRows = useMemo(() => (everyone.data ? (me.is_super_admin ? everyone.data.rows : campUsersOnly(everyone.data.rows, managerScope(me))) : []), [everyone.data, me]);

  const card = useRef(null);
  useFitToWindow(card);
  const bodyState = tab === 'holders' ? (holders.isPending ? 'loading' : `holders:${holderRows.length}`) : everyone.isPending ? 'loading' : `all:${allRows.length ? 'rows' : 'empty'}`;
  useSmoothHeight(card, `${tab}|${bodyState}`);

  const scroller = useRef(null);
  const sentinel = useRef(null);
  const listQuery = tab === 'holders' ? holders : everyone;
  const { hasNextPage, isFetchingNextPage } = listQuery;
  useInfiniteScroll({ sentinel, scroller, query: listQuery, ahead: LOAD_AHEAD_PX, remountKey: tab });

  const targetOf = (row) => ({ uuid: row.uuid, name: row.name, personalNumber: row.personalNumber, personalId: row.personalId });
  const openPermissions = (row) => setPermissionsFor(targetOf(row));
  const openDetails = (row) => setDetailsFor(targetOf(row));

  const holdersCount = hasNextPage ? `${holderRows.length}+ בעלי תפקידים` : totalText(holderRows.length, 'בעל תפקיד', 'בעלי תפקידים');
  const count = tab === 'holders' ? (holders.isSuccess ? holdersCount : '') : totalText(everyone.data?.total, 'משתמש', 'משתמשים');

  return (
    <div>
      <PageHead hideTitle title="משתמשים והרשאות" />

      <section ref={card} className="card fit-card">
        <div className="toolbar">
          <Seg
            label="תצוגה"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'holders', label: 'בעלי תפקידים', count: filtered || holders.hasNextPage ? undefined : shownHolders?.length },
              { value: 'all', label: 'כל המשתמשים' },
            ]}
          />
          <SearchField width={260} value={text} placeholder="שם או מספר אישי" aria-label="חיפוש לפי שם או מספר אישי" autoComplete="off" onChange={setText} />
          <PeopleFilters filters={filters} onChange={setFilters} />
          <span className="grow" />
          <span className="ppl-count" aria-live="polite">
            {count}
          </span>
          {/* A new person, from Vatican's details, is the super admin's alone (2026-12-22); the API refuses anyone else. */}
          {me.is_super_admin ? (
            <Button size="sm" variant="primary" icon="plus" data-tour="new-user" onClick={() => setCreating(true)}>
              משתמש חדש
            </Button>
          ) : null}
        </div>

        <FadeIn key={tab} className="fit-fill">
        {settled.kind === 'invalid' ? (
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
            </EmptyState>
          ) : (
            <EmptyState title="אין עדיין בעלי תפקידים">אפשר לשבץ תפקיד לכל משתמש דרך &quot;כל המשתמשים&quot;.</EmptyState>
          )
        ) : everyone.isPending ? (
          <div className="card-body">
            <Loading rows={6} />
          </div>
        ) : everyone.isError ? (
          <div className="card-body">
            <ErrorNotice error={everyone.error} onRetry={() => void everyone.refetch()} />
          </div>
        ) : (
          <div className={`fit-fill${everyone.isPlaceholderData ? ' is-stale' : ''}`}>
            {allRows.length ? (
              <PeopleTable
                scroll
                scrollRef={scroller}
                rows={allRows}
                onOpen={openPermissions}
                onDetails={openDetails}
                footer={
                  <ListEnd sentinel={sentinel} loadingMore={isFetchingNextPage} hasMore={hasNextPage}>
                    {allRows.length > PAGE_SIZE ? `הוצגו כל ${allRows.length} המשתמשים.` : null}
                  </ListEnd>
                }
              />
            ) : (
              <EmptyState title="לא נמצאו משתמשים">אפשר לנסות שם אחר או מספר אישי אחר.</EmptyState>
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
