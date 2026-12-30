'use client';

import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Ticket } from '@/components/booking/Ticket';
import { AnimatedText } from '@/components/ui/AnimatedText';
import { usePresence } from '@/components/ui/usePresence';
import { Button } from '@/components/ui/Button';
import { ClearFilters } from '@/components/ui/ClearFilters';
import { Seg } from '@/components/ui/Controls';
import { insightsApi } from '@/lib/api/endpoints';
import { LOAD_AHEAD_PX, MIN_LIST_HEIGHT, PAGE_SIZE } from '@/features/queue/constants';

import { EmptyState, ErrorNotice, Loading } from '@/components/ui/Feedback';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { PageHead } from '@/components/ui/PageHead';
import { SearchField } from '@/components/ui/SearchField';
import { useSmoothHeight } from '@/components/ui/SmoothSize';
import { useStatusAction } from '@/features/bookings/useStatusAction';
import { bookingsApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { unitDepartments } from '@/lib/departments';
import { ROLE_NAME, SHOW_DEPARTMENTS, STAGE_SHORT } from '@/lib/labels';
import { CONTENT_FADE_MS, EASE_OUT, prefersReducedMotion } from '@/lib/motion';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { useSession } from '@/providers/SessionProvider';
import { handlerRoleOf, typeIds, useTopicNcos } from './useTopicNcos';
import { workflowFilterOptions, normalizeWorkflowFilters } from './workflow-filters';
import { advancedCount, DEFAULT_FILTERS, parseFilters, SORTS, toApiParams, toSearchParams } from './filters';
import { useInfiniteScroll } from '@/lib/useInfiniteScroll';
import { Reveal } from '@/components/ui/Reveal';
import { hasOwnRoute } from '@/lib/routeTypes';
import { ListEnd } from '@/components/ui/ListEnd';
import { useBookingPages } from '@/features/bookings/useBookingPages';
import { useBulkActions } from '@/features/bookings/useBulkActions';
import { SavedViews } from './SavedViews';
import { hasOwnQueue } from '@/lib/nav';
import { useListKeys } from '@/features/bookings/useListKeys';
import { bookingKey } from '@/features/bookings/useBookingDrawer';

const ASSIGNED_OPTIONS = [
  { value: '', label: 'כל הקריאות' },
  { value: 'me', label: 'שלי' },
  { value: 'none', label: 'ללא מטפל' },
];

export function RequestsScreen() {
  const { me, catalog, can, canAct } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const action = useStatusAction({ animateOut: true });

  const filters = useMemo(() => normalizeWorkflowFilters(parseFilters(new URLSearchParams(search.toString())), me, catalog), [search, me, catalog]);
  const [advancedOpen, setAdvancedOpen] = useState(() => advancedCount(filters) > 0);

  const update = useCallback(
    (patch, resetPage = true) => {
      const next = normalizeWorkflowFilters({ ...filters, ...patch, ...(resetPage ? { page: 1 } : {}) }, me, catalog);
      const query = toSearchParams(next, new URLSearchParams(search.toString())).toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [filters, pathname, router, search, me, catalog],
  );

  useEffect(() => {
    const raw = parseFilters(new URLSearchParams(search.toString()));
    if (raw.stage === filters.stage && raw.statuses === filters.statuses) return;
    const query = toSearchParams({ ...filters, page: 1 }, new URLSearchParams(search.toString())).toString();
    router.replace(query ? pathname + '?' + query : pathname, { scroll: false });
  }, [filters, search, pathname, router]);

  const [text, setText] = useState(filters.q);
  const [seenQ, setSeenQ] = useState(filters.q);
  if (filters.q !== seenQ) {
    setSeenQ(filters.q);
    setText(filters.q);
  }
  useEffect(() => {
    if (text.trim() === filters.q) return;
    const timer = window.setTimeout(() => update({ q: text.trim() }), 300);
    return () => window.clearTimeout(timer);
  }, [text, filters.q, update]);

  const apiParams = useMemo(() => toApiParams({ ...filters, page: 1 }, PAGE_SIZE), [filters]);
  const { query, rows, total } = useBookingPages([...keys.bookingList(apiParams), 'infinite'], (page, signal) => bookingsApi.list({ ...apiParams, page }, signal));
  const filtersKey = JSON.stringify(apiParams);
  const bulk = useBulkActions(rows, filtersKey, { decideMany: action.decideMany });
  const focusedKey = useListKeys(rows, filtersKey);
  const settled = !query.isPlaceholderData && query.data !== undefined;

  const card = useRef(null);
  const scroller = useRef(null);
  const sentinel = useRef(null);
  const hasRows = rows.length > 0;
  useFitToWindow(card, MIN_LIST_HEIGHT);
  useSmoothHeight(card, query.isPending ? 'loading' : hasRows ? 'rows' : 'empty');
  const shownKey = settled && hasRows ? filtersKey : null;
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!shownKey || !el || prefersReducedMotion()) return;
    const fade = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CONTENT_FADE_MS, easing: EASE_OUT });
    return () => fade.cancel();
  }, [shownKey]);
  const shownCount = useRef({ key: null, count: 0 });
  useLayoutEffect(() => {
    const { key, count: before } = shownCount.current;
    shownCount.current = { key: filtersKey, count: rows.length };
    const list = scroller.current?.querySelector('.tickets');
    if (!list || key !== filtersKey || before === 0 || rows.length <= before || prefersReducedMotion()) return;
    const fades = [...list.children].slice(before).map((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: CONTENT_FADE_MS, easing: EASE_OUT }));
    return () => fades.forEach((fade) => fade.cancel());
  }, [rows.length, filtersKey]);
  const { hasNextPage, isFetchingNextPage } = query;
  useInfiniteScroll({ sentinel, scroller, query, ahead: LOAD_AHEAD_PX, remountKey: hasRows });

  const ncos = useTopicNcos(can('users.manage'), filters.types, filters.handler);
  const ncoRole = handlerRoleOf(typeIds(filters.types));

  const overview = useQuery({ queryKey: keys.overview, queryFn: ({ signal }) => insightsApi.overview(signal), enabled: canAct || hasOwnQueue(me), staleTime: 60_000 });
  const waiting = overview.data?.awaiting_me?.count;

  const views = [
    { id: 'all', label: 'הכל' },
    { id: 'open', label: 'פתוחות' },
    ...(hasOwnQueue(me) ? [{ id: 'mine', label: 'ממתינות לי', count: waiting }] : []),
    { id: 'overdue', label: 'חורגות מיעד' },
    { id: 'decide', label: 'דורשות הכרעה' },
  ];

  const managedTypes = catalog.booking_types.filter((type) => me.managed_booking_types.includes(type.id));
  const pickedUnitDepartments = me.is_super_admin && SHOW_DEPARTMENTS && filters.units && !filters.units.includes(',') ? unitDepartments(catalog, filters.units) : [];
  const filterOptions = workflowFilterOptions(me, catalog, filters.types);
  const actsOnRoutes = (me.route_booking_types ?? []).length > 0;
  const showAssigned = actsOnRoutes && (!filters.types || filters.types.split(',').some((id) => hasOwnRoute(id)));
  const sorts = SORTS.filter((option) => !option.routeOnly || actsOnRoutes);
  const advanced = advancedCount(filters);
  const hasFilters = advanced > 0 || filters.ids || filters.q;
  const clearPresence = usePresence(Boolean(hasFilters), 220);

  return (
    <div>
      <PageHead title="ניהול קריאות" hideTitle />
      <section ref={card} className="card fit-card">
        <div className="toolbar">
          <Seg label="תצוגה" value={filters.view} onChange={(view) => update({ view })} options={views.map((view) => ({ value: view.id, label: view.label, count: view.count }))} />
          <SearchField id="requests-q" width={240} value={text} placeholder="מספר קריאה, מספר אישי או שם" aria-label="חיפוש לפי מספר קריאה, מספר אישי או שם" onChange={setText} />
          <div className="requests-filter-actions">
          <Button size="sm" icon="sliders" aria-expanded={advancedOpen} onClick={() => setAdvancedOpen((v) => !v)}>
            <AnimatedText>{advanced ? `סינון (${advanced})` : 'סינון'}</AnimatedText>
          </Button>
          {clearPresence.mounted ? (
            <ClearFilters closing={clearPresence.closing} disabled={!hasFilters} onClick={() => router.replace(filters.view === DEFAULT_FILTERS.view ? pathname : `${pathname}?view=${filters.view}`, { scroll: false })} />
          ) : null}
          </div>
          <span className="grow" />
          <div className="requests-sort-control">
          <label className="small muted" htmlFor="requests-sort">
            מיון
          </label>
          <Select autoWidth
            id="requests-sort"
            className="input requests-sort-select"
            style={{ paddingBlock: 5 }}
            value={`${filters.sort}|${filters.dir}`}
            onChange={(event) => {
              const chosen = SORTS.find((s) => s.value === event.target.value);
              if (chosen) update({ sort: chosen.sort, dir: chosen.dir });
            }}
            options={sorts} />
          </div>
        </div>

        <div className="toolbar saved-views-bar">
          <SavedViews />
        </div>

        <Reveal open={advancedOpen} className="adv-wrap" innerClassName="adv requests-filters">
          <Field label="תחום">
            <Select autoWidth className="input" value={filters.types} onChange={(event) => update({ types: event.target.value })} all="כל התחומים" options={managedTypes} />
          </Field>
          <Field label="שלב">
            <Select autoWidth className="input" value={filters.stage} onChange={(event) => update({ stage: event.target.value })} all="כל השלבים" options={filterOptions.stages} optionLabel={(id) => STAGE_SHORT[id]} />
          </Field>
          <Field label="סטטוס">
            <Select autoWidth className="input requests-status-select" value={filters.statuses} onChange={(event) => update({ statuses: event.target.value })} all="כל הסטטוסים" options={filterOptions.statuses} />
          </Field>
          {showAssigned ? (
            <Field label="הקצאת מטפל">
              <Select autoWidth className="input" value={filters.assigned} onChange={(event) => update({ assigned: event.target.value })} options={ASSIGNED_OPTIONS} />
            </Field>
          ) : null}
          {ncos?.length ? (
            <Field label={ROLE_NAME[ncoRole]}>
              <Select autoWidth className="input" value={filters.handler} onChange={(event) => update({ handler: event.target.value })} all={ncoRole === 'barber' ? 'כל הספרים' : 'כל משקי התחום'} options={ncos} optionValue={(person) => person.uuid} optionLabel={(person) => person.full_name} />
            </Field>
          ) : null}
          {me.is_super_admin ? (
            <Field label="יחידה">
              <Select autoWidth className="input" value={filters.units} onChange={(event) => update({ units: event.target.value, departments: '' })} all="כל היחידות" options={catalog.units} optionLabel={(unit) => unit.name} />
            </Field>
          ) : null}
          {pickedUnitDepartments.length ? (
            <Field label="מחלקה">
              <Select autoWidth className="input" value={filters.departments} onChange={(event) => update({ departments: event.target.value })} all="כל המחלקות" options={pickedUnitDepartments} optionLabel={(department) => department.name} />
            </Field>
          ) : null}
          <Field as="div" label="תאריך פתיחה">
            <DateRangePicker label="" value={{ from: filters.from, to: filters.to }} onChange={(range) => update({ from: range.from, to: range.to })} />
          </Field>
        </Reveal>

        {filters.ids ? (
          <div className="toolbar" style={{ background: 'var(--info-w)' }}>
            <span>מוצגות {filters.ids.split(',').length} קריאות שמרכיבות את המדד שנבחר.</span>
            <Button size="sm" variant="ghost" onClick={() => update({ ids: '' })}>
              הצגת הכל
            </Button>
          </div>
        ) : null}

        <div className={`fit-fill${query.isPlaceholderData ? ' is-stale' : ''}`}>
          {query.isPending ? (
            <div className="card-body">
              <Loading rows={8} />
            </div>
          ) : query.isError && !hasRows ? (
            <div className="card-body fade-in">
              <ErrorNotice error={query.error} onRetry={() => void query.refetch()} />
            </div>
          ) : hasRows ? (
            <>
            {bulk.bar}
            <div ref={scroller} className="queue-scroll">
              <div className="tickets" aria-busy={query.isFetching || undefined}>
                {rows.map((row, index) => (
                  <Ticket key={row.serial_number} booking={row} index={index + 1} onAction={action.start} outcome={action.outcomes[row.serial_number]} showSelectedIdentity={false} select={bulk.select(row)} focused={focusedKey === bookingKey(row)} />
                ))}
              </div>
              <ListEnd sentinel={sentinel} loadingMore={isFetchingNextPage} hasMore={hasNextPage}>{`הוצגו כל ${total} הקריאות.`}</ListEnd>
            </div>
            </>
          ) : (
            <div className="fade-in">
              <EmptyState title="אין קריאות שמתאימות לסינון.">אפשר לבחור תצוגה אחרת או לנקות את הסינון.</EmptyState>
            </div>
          )}
        </div>
      </section>
      {action.dialog}
      {bulk.dialog}
    </div>
  );
}
