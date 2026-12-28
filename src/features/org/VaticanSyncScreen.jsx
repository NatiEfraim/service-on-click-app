'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { ErrorNotice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { PageHead } from '@/components/ui/PageHead';
import { Icon } from '@/components/ui/Icon';
import { awaitsExport } from '@/components/ui/PendingExportTag';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { toApiError } from '@/lib/api/client';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { orgApi } from '@/lib/api/endpoints';
import { invalidateWork, keys } from '@/lib/api/keys';
import { useConfirm, useToast } from '@/providers/UiProvider';
import { BookingTypesDialog } from './BookingTypesDialog';
import { SyncPreview } from './SyncPreview';
import { useAfterOrgChange } from './useAfterOrgChange';
import {
  canPullUsers,
  createUnitHref,
  defaultSyncChoice,
  lacksTypes,
  NO_OPEN_UNITS,
  syncCountDetail,
  syncErrorMessage,
  syncRunMessage,
  syncSummary,
  syncUnitChoices,
  UNIT_AWAITS_EXPORT,
  UNIT_AWAITS_TYPES,
  UNIT_NOT_CREATED,
  unitAwaitsExport,
} from './vaticanSync';
import { useVaticanUnits, VaticanUnitSelect } from './VaticanUnitSelect';
import './org.css';
import { useVaticanRuns, runIsBusy, runProgress, runLabel } from './useVaticanRuns';

const SYNCS = [
  { kind: 'units', icon: 'building', title: 'משיכת יחידות', hint: 'רשימת היחידות מ-Vatican (רץ אוטומטית כל לילה ב-00:00).', label: 'משיכת יחידות' },
  { kind: 'ranks', icon: 'shield', title: 'משיכת דרגות', hint: 'רשימת הדרגות מ-Vatican (כל לילה ב-00:05).', label: 'משיכת דרגות' },
  { kind: 'users', icon: 'users', title: 'משיכת משתמשים', hint: 'אנשי היחידה שנבחרה: עדכון ויצירה, ומי שעזב עובר ליחידה החדשה שלו או מסומן כלא פעיל (כל לילה ב-00:15 לחט"ל).', label: 'משיכת משתמשים' },
];

const TYPES_HINT = 'ליחידה אין עדיין סוגי קריאות. בוחרים אותם לפני המשיכה, כי לפיהם האנשים מקבלים הרשאות.';
const EXPORT_CHECK_MS = 60_000;
const NO_UNITS_HINT = 'רשימת היחידות מ-Vatican עדיין ריקה. קודם מושכים יחידות.';
const choiceLabel = (choice) => (choice.unit ? `${choice.name} · במערכת` : choice.name);

function ClosedUnitHint({ choice, onCreate }) {
  if (unitAwaitsExport(choice)) return <span>{UNIT_AWAITS_EXPORT}{lacksTypes(choice) ? ` ${UNIT_AWAITS_TYPES}` : ''}</span>;
  return (
    <>
      <span>{UNIT_NOT_CREATED}</span>
      <Button size="sm" variant="primary" icon="plus" onClick={onCreate}>ליצירת היחידה</Button>
    </>
  );
}

export function VaticanSyncScreen() {
  const client = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const router = useRouter();
  const afterOrgChange = useAfterOrgChange();
  const org = useQuery({
    queryKey: keys.org,
    queryFn: ({ signal }) => orgApi.list(signal),
    refetchInterval: ({ state }) => (state.data?.some((unit) => awaitsExport(unit.is_exported)) ? EXPORT_CHECK_MS : false),
  });
  const vatican = useVaticanUnits();
  const choices = useMemo(() => (org.data && vatican.data ? syncUnitChoices(vatican.data, org.data) : []), [org.data, vatican.data]);
  const [picked, setPicked] = useState(null);
  const chosen = choices.find((choice) => choice.unit && choice.vatican_id === picked) ?? defaultSyncChoice(choices);
  const noTypes = lacksTypes(chosen);
  const [choosingTypes, setChoosingTypes] = useState(false);
  const [results, setResults] = useState({});
  const [failures, setFailures] = useState({});
  const [progress, setProgress] = useState({});
  const [history, setHistory] = useState([]);
  const [clearingHistory, setClearingHistory] = useState(false);
  const successTimers = useRef({});
  const screen = useRef(null);
  const handled = useRef(new Set());
  const latestIds = useRef({});
  const [phaseLabels, setPhaseLabels] = useState({});
  const [busyKinds, setBusyKinds] = useState({});
  const runs = useVaticanRuns((result) => {
    const { kind } = result;
    if (handled.current.has(result.id)) return;
    if (latestIds.current[kind] !== result.id) {
      latestIds.current[kind] = result.id;
      window.clearTimeout(successTimers.current[kind]);
      setResults((current) => ({ ...current, [kind]: null }));
      setFailures((current) => ({ ...current, [kind]: null }));
    }
    setPhaseLabels((current) => ({ ...current, [kind]: runIsBusy(result) ? runLabel(result) : null }));
    setBusyKinds((current) => ({ ...current, [kind]: runIsBusy(result) }));
    setProgress((current) => ({ ...current, [kind]: runProgress(result) }));
    if (runIsBusy(result)) return;
    handled.current.add(result.id);
    if (handled.current.size > 64) handled.current.delete(handled.current.values().next().value);
    if (result.status === 'failed') {
      setFailures((current) => ({ ...current, [kind]: syncRunMessage(result.message) }));
      toast(syncRunMessage(result.message), 'bad');
      return;
    }
    const summary = syncSummary(result.counts) || 'לא היה מה לעדכן.';
    setResults((current) => ({ ...current, [kind]: summary }));
    setHistory((current) => [{ kind, summary, counts: result.counts ?? {}, at: new Date() }, ...current].slice(0, 8));
    toast('המשיכה הושלמה.', 'ok');
    successTimers.current[kind] = window.setTimeout(() => {
      setResults((current) => ({ ...current, [kind]: null }));
      setProgress((current) => ({ ...current, [kind]: 0 }));
    }, 5000);
    void afterOrgChange();
    if (result.counts?.canceled_bookings > 0) void invalidateWork(client);
  });

  const sync = useMutation({
    mutationFn: ({ kind, unitId }) => (kind === 'users' ? orgApi.vaticanSync.users(unitId) : orgApi.vaticanSync[kind]()),
    onMutate: ({ kind }) => {
      window.clearTimeout(successTimers.current[kind]);
      setResults((current) => ({ ...current, [kind]: null }));
      setFailures((current) => ({ ...current, [kind]: null }));
      setProgress((current) => ({ ...current, [kind]: 0 }));
    },
    onSuccess: (result) => runs.track(result.run),
    onError: async (e, { kind }) => {
      const recovered = await runs.refetch();
      if (recovered.data?.some((run) => run.kind === kind && runIsBusy(run))) return;
      setFailures((current) => ({ ...current, [kind]: syncErrorMessage(toApiError(e)) }));
      setProgress((current) => ({ ...current, [kind]: 0 }));
      toast(syncErrorMessage(toApiError(e)), 'bad');
    },
  });
  const running = sync.isPending ? sync.variables.kind : Object.keys(busyKinds).find((kind) => busyKinds[kind]) || (runs.isPending || runs.isError ? 'reconnecting' : null);
  const [checking, setChecking] = useState(false);
  const pullPeople = async () => {
    const unit = chosen.unit;
    const name = chosen.name;
    let counts;
    setChecking(true);
    try {
      counts = (await orgApi.vaticanSync.previewUsers(unit.id)).data;
    } catch (e) {
      toast(syncErrorMessage(toApiError(e)), 'bad');
      return;
    } finally {
      setChecking(false);
    }
    const ok = await confirm({
      title: `למשוך משתמשים ליחידה ${name}?`,
      body: <SyncPreview counts={counts} />,
      confirmLabel: 'משיכה',
      cancelLabel: 'ביטול',
      tone: counts.deleted > 0 || counts.unchecked > 0 || counts.canceled_bookings > 0 ? 'danger' : undefined,
    });
    if (ok) sync.mutate({ kind: 'users', unitId: unit.id });
  };
  const shown = SYNCS.find(({ kind }) => kind === running)?.kind ?? SYNCS.find(({ kind }) => results[kind] || failures[kind])?.kind ?? null;
  const percent = shown ? Math.round(progress[shown] ?? 0) : 0;
  const historyCard = useRef(null);
  useFitToWindow(historyCard);
  const pickUnit = (vaticanId) => {
    setPicked(vaticanId);
    setResults((current) => ({ ...current, users: null }));
    setFailures((current) => ({ ...current, users: null }));
    setProgress((current) => ({ ...current, users: 0 }));
  };
  const peopleHint = () => {
    if (vatican.data?.length === 0) return NO_UNITS_HINT;
    if (choices.length > 0 && !chosen) return NO_OPEN_UNITS;
    if (noTypes) return TYPES_HINT;
    return unitAwaitsExport(chosen) ? UNIT_AWAITS_EXPORT : null;
  };
  const clearHistory = async () => {
    if (!history.length || clearingHistory) return;
    const list = screen.current?.querySelector('.vsync-history-list');
    const removed = new Set(history);
    setClearingHistory(true);
    let collapse;
    try {
      if (list && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        await list.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, fill: 'forwards' }).finished;
        collapse = list.animate(
          [{ height: `${list.getBoundingClientRect().height}px`, opacity: 0 }, { height: '82px', opacity: 0 }],
          { duration: 420, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' },
        );
        await collapse.finished;
      }
      setHistory((current) => current.filter((entry) => !removed.has(entry)));
      setClearingHistory(false);
      requestAnimationFrame(() => list?.getAnimations().forEach((animation) => animation.cancel()));
    } catch {
      collapse?.cancel();
      setClearingHistory(false);
    }
  };
  useEffect(() => {
    const timers = successTimers.current;
    return () => Object.values(timers).forEach((timer) => window.clearTimeout(timer));
  }, []);

  return (
    <div ref={screen}>
      <PageHead hideTitle title="משיכה מ-Vatican" />
      {runs.isError ? <ErrorNotice error={runs.error} onRetry={() => void runs.refetch()} /> : null}
      <section className="vsync-control-room" aria-label="מרכז בקרה לסנכרון Vatican">
        <div className="vs-control-top"><span className="vs-live-dot" /> <b>חדר בקרה Vatican</b><span className={`vs-top-meter${results[shown] ? ' is-done' : failures[shown] ? ' is-failed' : ''}`} role="progressbar" aria-label="התקדמות הסנכרון" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><i style={{ inlineSize: `${percent}%` }} /></span><b className="vs-top-percent">{shown ? `${percent}%` : ''}</b><small>{running ? 'סנכרון פעיל' : 'מערכת מחוברת'}</small></div>
        {org.isError || vatican.isError ? (
          <ErrorNotice
            error={org.error ?? vatican.error}
            onRetry={() => [org, vatican].filter((query) => query.isError).forEach((query) => void query.refetch())}
            title="לא ניתן לטעון את רשימת היחידות."
          />
        ) : null}
        <div className="vs-control-stack">
          {SYNCS.map(({ kind, icon, title, hint }, index) => {
            const people = kind === 'users';
            const state = `${running === kind ? ' is-running' : ''}${results[kind] ? ' is-done' : ''}${failures[kind] ? ' is-failed' : ''}`;
            return (
              <div key={kind} data-tour={`vsync-${kind}`} className={`vs-control-row${state}`}>
                <span className="vs-control-index">0{index + 1}</span>
                <span className="vs-control-icon"><Icon name={icon} /></span>
                <span className="vs-control-copy"><b>{title}</b><small>{failures[kind] || phaseLabels[kind] || (people && peopleHint()) || hint}</small></span>
                {people ? (
                  <Field as="div" label="יחידה ב-Vatican">
                    <VaticanUnitSelect
                      value={chosen?.vatican_id ?? ''}
                      loading={org.isPending || vatican.isPending}
                      disabled={Boolean(running)}
                      options={choices}
                      optionLabel={choiceLabel}
                      optionDisabled={(choice) => !canPullUsers(choice)}
                      optionHint={(choice) => <ClosedUnitHint choice={choice} onCreate={() => router.push(createUnitHref(choice.vatican_id))} />}
                      onChange={pickUnit}
                    />
                  </Field>
                ) : null}
                {people && noTypes ? (
                  <Button size="sm" className="vs-control-action" icon="list" disabled={Boolean(running)} onClick={() => setChoosingTypes(true)}>סוגי קריאות</Button>
                ) : (
                  <Button size="sm" data-tour={`vsync-run-${kind}`} className={`vs-control-action${state}`} icon="sync" loading={running === kind || (people && checking)} disabled={Boolean(running) || checking || (people && !canPullUsers(chosen))} onClick={() => (people ? void pullPeople() : sync.mutate({ kind }))}>{running === kind ? 'מושך…' : results[kind] ? 'סונכרן' : failures[kind] ? 'נסה שוב' : 'סנכרן'}</Button>
                )}
              </div>
            );
          })}
        </div>
      </section>
      <SmoothSize className="vsync-history-size"><Card ref={historyCard} className="vsync-history fit-card" title="סנכרונים אחרונים" hint="היסטוריה מקומית של הסנכרונים שבוצעו בעמוד הזה"><CardBody className="fit-fill"><div className="vsync-history-toolbar"><span>{history.length ? `${history.length} סנכרונים אחרונים` : 'אין סנכרונים להצגה'}</span><Button size="sm" variant="ghost" icon="trash" disabled={!history.length || clearingHistory} onClick={clearHistory}>ניקוי היסטוריה</Button></div><div className={`vsync-history-list${clearingHistory ? ' is-clearing' : ''}${history.length ? '' : ' is-empty'}`}>{history.map((entry, index) => <div key={`${entry.kind}-${entry.at.getTime()}-${index}`} className={`vsync-history-item-shell${index === 0 ? ' is-new' : ''}`}><article className="vsync-history-item"><div className="vsync-history-head"><b>{SYNCS.find((syncItem) => syncItem.kind === entry.kind)?.title ?? entry.kind}</b><time dateTime={entry.at.toISOString()}>{entry.at.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</time></div><div className="vsync-history-details">{Object.entries(entry.counts).filter(([, count]) => Number(count) > 0).map(([key, count]) => <p key={key}>{syncCountDetail(entry.kind, key, count)}</p>)}</div></article></div>)}{!history.length ? <div className="vsync-history-empty" role="status">היסטוריית הסנכרונים ריקה כרגע.</div> : null}</div></CardBody></Card></SmoothSize>
      {choosingTypes && chosen ? <BookingTypesDialog unit={chosen.unit} onClose={() => setChoosingTypes(false)} /> : null}
    </div>
  );
}
