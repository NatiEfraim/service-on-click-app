'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { ErrorNotice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { PageHead } from '@/components/ui/PageHead';
import { SearchSelect } from '@/components/ui/SearchSelect';
import { Icon } from '@/components/ui/Icon';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { toApiError } from '@/lib/api/client';
import { useFitToWindow } from '@/lib/useFitToWindow';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useConfirm, useToast } from '@/providers/UiProvider';
import { BASE_UNIT_ID } from './rules';
import { SyncPreview } from './SyncPreview';
import { UnitDialog } from './UnitDialog';
import { useAfterOrgChange } from './useAfterOrgChange';
import { syncCountDetail, syncErrorMessage, syncRunMessage, syncSummary } from './vaticanSync';
import './org.css';
import { useVaticanRuns, runIsBusy, runProgress, runLabel } from './useVaticanRuns';

const SYNCS = [
  { kind: 'units', icon: 'building', title: 'משיכת יחידות', hint: 'רשימת היחידות מ-Vatican (רץ אוטומטית כל לילה ב-00:00).', label: 'משיכת יחידות' },
  { kind: 'ranks', icon: 'shield', title: 'משיכת דרגות', hint: 'רשימת הדרגות מ-Vatican (כל לילה).', label: 'משיכת דרגות' },
  { kind: 'users', icon: 'users', title: 'משיכת משתמשים', hint: 'אנשי היחידה שנבחרה: עדכון, יצירה ומחיקה של מי שעזב (כל לילה ב-00:15 לחט"ל).', label: 'משיכת משתמשים' },
];

/** Super admin: run the nightly Vatican syncs now, one at a time. */
export function VaticanSyncScreen() {
  const toast = useToast();
  const confirm = useConfirm();
  const afterOrgChange = useAfterOrgChange();
  const org = useQuery({ queryKey: keys.org, queryFn: ({ signal }) => orgApi.list(signal) });
  const units = org.data ?? [];
  // the people sync's unit list: every Vatican unit; one not in the application yet is created first (UnitDialog)
  const vaticanUnits = useQuery({ queryKey: ['org', 'vatican-units'], queryFn: ({ signal }) => orgApi.vaticanUnits(signal) });
  const choices = vaticanUnits.data ?? [];
  const [pickedVatican, setPickedVatican] = useState(null);
  const [creating, setCreating] = useState(false);
  const linkedUnit = (vaticanId) => units.find((unit) => unit.vatican_id && String(unit.vatican_id) === String(vaticanId)) ?? null;
  const chosenVatican = choices.find((choice) => choice.vatican_id === pickedVatican)
    ?? choices.find((choice) => linkedUnit(choice.vatican_id)?.id === BASE_UNIT_ID)
    ?? choices.find((choice) => choice.used) ?? choices[0] ?? null;
  const chosenLinked = chosenVatican ? linkedUnit(chosenVatican.vatican_id) : null;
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
      title: `למשוך משתמשים ליחידה ${name}?`,
      body: <SyncPreview counts={counts} />,
      confirmLabel: 'משיכה',
      cancelLabel: 'ביטול',
      tone: counts.deleted > 0 ? 'danger' : undefined,
    });
    if (ok) sync.mutate({ kind: 'users', unitId: unit.id });
  };
  // the sync the top bar shows: the one going, else the one that just ended
  const shown = SYNCS.find(({ kind }) => kind === running)?.kind ?? SYNCS.find(({ kind }) => results[kind] || failures[kind])?.kind ?? null;
  const percent = shown ? Math.round(progress[shown] ?? 0) : 0;
  // the history grows with its entries, down to the bottom of the window; only then does its list scroll
  const historyCard = useRef(null);
  useFitToWindow(historyCard);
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
        {org.isError ? <ErrorNotice error={org.error} onRetry={() => void org.refetch()} title="לא ניתן לטעון את רשימת היחידות." /> : null}
        <div className="vs-control-stack">
          {SYNCS.map(({ kind, icon, title, hint }, index) => <div key={kind} className={`vs-control-row${running === kind ? ' is-running' : ''}${results[kind] ? ' is-done' : ''}${failures[kind] ? ' is-failed' : ''}`}><span className="vs-control-index">0{index + 1}</span><span className="vs-control-icon"><Icon name={icon} /></span><span className="vs-control-copy"><b>{title}</b><small>{failures[kind] || phaseLabels[kind] || hint}</small></span>{kind === 'users' ? <Field label="יחידה"><SearchSelect className="vs-control-unit" value={chosenVatican?.vatican_id ?? ''} disabled={Boolean(running) || !choices.length} placeholder="בחרו יחידה" searchPlaceholder="חיפוש יחידה" emptyText="לא נמצאו יחידות" options={choices} optionValue={(choice) => choice.vatican_id} optionLabel={(choice) => (choice.used ? choice.name : `${choice.name} · לא באפליקציה`)} onChange={setPickedVatican} /></Field> : null}<Button size="sm" className={`vs-control-action${running === kind ? ' is-running' : ''}${results[kind] ? ' is-done' : ''}${failures[kind] ? ' is-failed' : ''}`} icon="sync" loading={running === kind || (kind === 'users' && checking)} disabled={Boolean(running) || checking || (kind === 'users' && !chosenVatican)} onClick={() => (kind !== 'users' ? sync.mutate({ kind }) : chosenLinked ? void pullPeople() : setCreating(true))}>{running === kind ? 'מושך…' : results[kind] ? 'סונכרן' : failures[kind] ? 'נסה שוב' : 'סנכרן'}</Button></div>)}
        </div>
      </section>
      {creating && chosenVatican ? <UnitDialog units={units} initialVaticanId={chosenVatican.vatican_id} onClose={() => setCreating(false)} onSaved={(id) => sync.mutate({ kind: 'users', unitId: id })} /> : null}
      <SmoothSize className="vsync-history-size"><Card ref={historyCard} className="vsync-history fit-card" title="סנכרונים אחרונים" hint="היסטוריה מקומית של הסנכרונים שבוצעו בעמוד הזה"><CardBody className="fit-fill"><div className="vsync-history-toolbar"><span>{history.length ? `${history.length} סנכרונים אחרונים` : 'אין סנכרונים להצגה'}</span><Button size="sm" variant="ghost" icon="trash" disabled={!history.length || clearingHistory} onClick={clearHistory}>ניקוי היסטוריה</Button></div><div className={`vsync-history-list${clearingHistory ? ' is-clearing' : ''}${history.length ? '' : ' is-empty'}`}>{history.map((entry, index) => <div key={`${entry.kind}-${entry.at.getTime()}-${index}`} className={`vsync-history-item-shell${index === 0 ? ' is-new' : ''}`}><article className="vsync-history-item"><div className="vsync-history-head"><b>{SYNCS.find((syncItem) => syncItem.kind === entry.kind)?.title ?? entry.kind}</b><time dateTime={entry.at.toISOString()}>{entry.at.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</time></div><div className="vsync-history-details">{Object.entries(entry.counts).filter(([, count]) => Number(count) > 0).map(([key, count]) => <p key={key}>{syncCountDetail(entry.kind, key, count)}</p>)}</div></article></div>)}{!history.length ? <div className="vsync-history-empty" role="status">היסטוריית הסנכרונים ריקה כרגע.</div> : null}</div></CardBody></Card></SmoothSize>
    </div>
  );
}
