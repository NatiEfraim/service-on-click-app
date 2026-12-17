'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { ErrorNotice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { PageHead } from '@/components/ui/PageHead';
import { Icon } from '@/components/ui/Icon';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { toApiError } from '@/lib/api/client';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useConfirm, useToast } from '@/providers/UiProvider';
<<<<<<< HEAD
import { BASE_UNIT_ID } from './rules';
import { SyncPreview } from './SyncPreview';
=======
import { BookingTypesDialog } from './BookingTypesDialog';
>>>>>>> 3bfbb51b745dd38bb6135da1adab45f789f700c0
import { UnitDialog } from './UnitDialog';
import { useAfterOrgChange } from './useAfterOrgChange';
import { defaultSyncChoice, missingStep, syncCountDetail, syncErrorMessage, syncRunMessage, syncSummary, syncUnitChoices } from './vaticanSync';
import { useVaticanUnits, VaticanUnitSelect } from './VaticanUnitSelect';
import './org.css';
import { useVaticanRuns, runIsBusy, runProgress, runLabel } from './useVaticanRuns';

const SYNCS = [
  { kind: 'units', icon: 'building', title: 'משיכת יחידות', hint: 'רשימת היחידות מ-Vatican (רץ אוטומטית כל לילה ב-00:00).', label: 'משיכת יחידות' },
  { kind: 'ranks', icon: 'shield', title: 'משיכת דרגות', hint: 'רשימת הדרגות מ-Vatican (כל לילה ב-00:05).', label: 'משיכת דרגות' },
  { kind: 'users', icon: 'users', title: 'משיכת משתמשים', hint: 'אנשי היחידה שנבחרה: עדכון, יצירה ומחיקה של מי שעזב (כל לילה ב-00:15 לחט"ל).', label: 'משיכת משתמשים' },
];

/** What the people row offers in place of its sync while the chosen unit is not ready for one (missingStep()). */
const STEPS = {
  add: { icon: 'plus', label: 'הוספה למערכת', hint: 'היחידה עוד לא במערכת. מוסיפים אותה, בוחרים לה סוגי קריאות, ואז מושכים את האנשים שלה.' },
  types: { icon: 'list', label: 'סוגי קריאות', hint: 'ליחידה אין עדיין סוגי קריאות. בוחרים אותם לפני המשיכה, כי לפיהם האנשים מקבלים הרשאות.' },
};
const NO_UNITS_HINT = 'רשימת היחידות מ-Vatican עדיין ריקה. קודם מושכים יחידות.';
const choiceLabel = (choice) => (choice.unit ? `${choice.name} · במערכת` : choice.name);

/** Super admin: run the nightly Vatican syncs now, one at a time. */
export function VaticanSyncScreen() {
  const toast = useToast();
  const confirm = useConfirm();
  const afterOrgChange = useAfterOrgChange();
  const org = useQuery({ queryKey: keys.org, queryFn: ({ signal }) => orgApi.list(signal) });
  const vatican = useVaticanUnits();
  // Every unit of Vatican's list, chosen by its vatican_id. Both lists first: without ours, each would seem to be missing here.
  const choices = useMemo(() => (org.data && vatican.data ? syncUnitChoices(vatican.data, org.data) : []), [org.data, vatican.data]);
  const [picked, setPicked] = useState(null);
  const chosen = choices.find((choice) => choice.vatican_id === picked) ?? defaultSyncChoice(choices);
  const step = missingStep(chosen);
  const [dialog, setDialog] = useState(null);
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
  // a people sync deletes for good whoever Vatican no longer lists, so what it would do is shown and asked about first
  const [checking, setChecking] = useState(false);
  const pullPeople = async () => {
    const unit = chosenLinked;
    const name = chosenVatican.name;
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
<<<<<<< HEAD
      title: `למשוך משתמשים ליחידה ${name}?`,
      body: <SyncPreview counts={counts} />,
=======
      title: `למשוך משתמשים ליחידה ${chosen.name}?`,
      body: 'משתמשים של היחידה שכבר לא מופיעים ב-Vatican יימחקו לצמיתות, יחד עם כל הקריאות שלהם. לא ניתן לשחזר. בעלי תפקידי ניהול לא יימחקו.',
>>>>>>> 3bfbb51b745dd38bb6135da1adab45f789f700c0
      confirmLabel: 'משיכה',
      cancelLabel: 'ביטול',
      tone: counts.deleted > 0 ? 'danger' : undefined,
    });
<<<<<<< HEAD
    if (ok) sync.mutate({ kind: 'users', unitId: unit.id });
=======
    if (ok) sync.mutate({ kind: 'users', unitId: chosen.unit.id });
>>>>>>> 3bfbb51b745dd38bb6135da1adab45f789f700c0
  };
  // the sync the top bar shows: the one going, else the one that just ended
  const shown = SYNCS.find(({ kind }) => kind === running)?.kind ?? SYNCS.find(({ kind }) => results[kind] || failures[kind])?.kind ?? null;
  const percent = shown ? Math.round(progress[shown] ?? 0) : 0;
  // the history grows with its entries, down to the bottom of the window; only then does its list scroll
  const historyCard = useRef(null);
  useFitToWindow(historyCard);
  // Another unit: what the row says about the last one (done, failed) goes.
  const pickUnit = (vaticanId) => {
    setPicked(vaticanId);
    setResults((current) => ({ ...current, users: null }));
    setFailures((current) => ({ ...current, users: null }));
    setProgress((current) => ({ ...current, users: 0 }));
  };
  const peopleHint = vatican.data?.length === 0 ? NO_UNITS_HINT : STEPS[step]?.hint;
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
<<<<<<< HEAD
          {SYNCS.map(({ kind, icon, title, hint }, index) => <div key={kind} className={`vs-control-row${running === kind ? ' is-running' : ''}${results[kind] ? ' is-done' : ''}${failures[kind] ? ' is-failed' : ''}`}><span className="vs-control-index">0{index + 1}</span><span className="vs-control-icon"><Icon name={icon} /></span><span className="vs-control-copy"><b>{title}</b><small>{failures[kind] || phaseLabels[kind] || hint}</small></span>{kind === 'users' ? <Field label="יחידה"><SearchSelect className="vs-control-unit" value={chosenVatican?.vatican_id ?? ''} disabled={Boolean(running) || !choices.length} placeholder="בחרו יחידה" searchPlaceholder="חיפוש יחידה" emptyText="לא נמצאו יחידות" options={choices} optionValue={(choice) => choice.vatican_id} optionLabel={(choice) => (choice.used ? choice.name : `${choice.name} · לא באפליקציה`)} onChange={setPickedVatican} /></Field> : null}<Button size="sm" className={`vs-control-action${running === kind ? ' is-running' : ''}${results[kind] ? ' is-done' : ''}${failures[kind] ? ' is-failed' : ''}`} icon="sync" loading={running === kind || (kind === 'users' && checking)} disabled={Boolean(running) || checking || (kind === 'users' && !chosenVatican)} onClick={() => (kind !== 'users' ? sync.mutate({ kind }) : chosenLinked ? void pullPeople() : setCreating(true))}>{running === kind ? 'מושך…' : results[kind] ? 'סונכרן' : failures[kind] ? 'נסה שוב' : 'סנכרן'}</Button></div>)}
=======
          {SYNCS.map(({ kind, icon, title, hint }, index) => {
            const people = kind === 'users';
            const state = `${running === kind ? ' is-running' : ''}${results[kind] ? ' is-done' : ''}${failures[kind] ? ' is-failed' : ''}`;
            return (
              <div key={kind} className={`vs-control-row${state}`}>
                <span className="vs-control-index">0{index + 1}</span>
                <span className="vs-control-icon"><Icon name={icon} /></span>
                <span className="vs-control-copy"><b>{title}</b><small>{failures[kind] || phaseLabels[kind] || (people && peopleHint) || hint}</small></span>
                {people ? (
                  <Field as="div" label="יחידה ב-Vatican">
                    <VaticanUnitSelect
                      value={chosen?.vatican_id ?? ''}
                      loading={org.isPending || vatican.isPending}
                      disabled={Boolean(running)}
                      options={choices}
                      optionLabel={choiceLabel}
                      onChange={pickUnit}
                    />
                  </Field>
                ) : null}
                {people && step ? (
                  <Button size="sm" className="vs-control-action" icon={STEPS[step].icon} disabled={Boolean(running)} onClick={() => setDialog(step)}>{STEPS[step].label}</Button>
                ) : (
                  <Button size="sm" className={`vs-control-action${state}`} icon="sync" loading={running === kind} disabled={Boolean(running) || (people && !chosen)} onClick={() => (people ? void pullPeople() : sync.mutate({ kind }))}>{running === kind ? 'מושך…' : results[kind] ? 'סונכרן' : failures[kind] ? 'נסה שוב' : 'סנכרן'}</Button>
                )}
              </div>
            );
          })}
>>>>>>> 3bfbb51b745dd38bb6135da1adab45f789f700c0
        </div>
      </section>
      <SmoothSize className="vsync-history-size"><Card ref={historyCard} className="vsync-history fit-card" title="סנכרונים אחרונים" hint="היסטוריה מקומית של הסנכרונים שבוצעו בעמוד הזה"><CardBody className="fit-fill"><div className="vsync-history-toolbar"><span>{history.length ? `${history.length} סנכרונים אחרונים` : 'אין סנכרונים להצגה'}</span><Button size="sm" variant="ghost" icon="trash" disabled={!history.length || clearingHistory} onClick={clearHistory}>ניקוי היסטוריה</Button></div><div className={`vsync-history-list${clearingHistory ? ' is-clearing' : ''}${history.length ? '' : ' is-empty'}`}>{history.map((entry, index) => <div key={`${entry.kind}-${entry.at.getTime()}-${index}`} className={`vsync-history-item-shell${index === 0 ? ' is-new' : ''}`}><article className="vsync-history-item"><div className="vsync-history-head"><b>{SYNCS.find((syncItem) => syncItem.kind === entry.kind)?.title ?? entry.kind}</b><time dateTime={entry.at.toISOString()}>{entry.at.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</time></div><div className="vsync-history-details">{Object.entries(entry.counts).filter(([, count]) => Number(count) > 0).map(([key, count]) => <p key={key}>{syncCountDetail(entry.kind, key, count)}</p>)}</div></article></div>)}{!history.length ? <div className="vsync-history-empty" role="status">היסטוריית הסנכרונים ריקה כרגע.</div> : null}</div></CardBody></Card></SmoothSize>
      {dialog === 'add' && chosen ? (
        <UnitDialog unit={null} units={org.data ?? []} vaticanId={chosen.vatican_id} onClose={() => setDialog(null)} onSaved={(id, saved) => pickUnit(String(saved.vatican_id))} />
      ) : null}
      {dialog === 'types' && chosen?.unit ? <BookingTypesDialog unit={chosen.unit} onClose={() => setDialog(null)} /> : null}
    </div>
  );
}
