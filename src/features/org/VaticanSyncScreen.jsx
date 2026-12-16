'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card, CardBody } from '@/components/ui/Card';
import { ErrorNotice } from '@/components/ui/Feedback';
import { Field } from '@/components/ui/Field';
import { PageHead } from '@/components/ui/PageHead';
import { Select } from '@/components/ui/Select';
import { Icon } from '@/components/ui/Icon';
import { SmoothSize } from '@/components/ui/SmoothSize';
import { toApiError } from '@/lib/api/client';
import { orgApi } from '@/lib/api/endpoints';
import { keys } from '@/lib/api/keys';
import { useToast } from '@/providers/UiProvider';
import { BASE_UNIT_ID } from './rules';
import { useAfterOrgChange } from './useAfterOrgChange';
import { syncCountDetail, syncErrorMessage, syncSummary } from './vaticanSync';
import './org.css';

const SYNCS = [
  { kind: 'units', icon: 'building', title: 'משיכת יחידות', hint: 'רשימת היחידות מ-Vatican (רץ אוטומטית כל לילה ב-00:00).', label: 'משיכת יחידות' },
  { kind: 'ranks', icon: 'shield', title: 'משיכת דרגות', hint: 'רשימת הדרגות מ-Vatican (כל לילה).', label: 'משיכת דרגות' },
  { kind: 'users', icon: 'users', title: 'משיכת משתמשים', hint: 'אנשי היחידה שנבחרה: עדכון, יצירה ומחיקה של מי שעזב (כל לילה ב-00:15 לחט"ל).', label: 'משיכת משתמשים' },
];

/** Super admin: run the nightly Vatican syncs now, one at a time. */
export function VaticanSyncScreen() {
  const toast = useToast();
  const afterOrgChange = useAfterOrgChange();
  const org = useQuery({ queryKey: keys.org, queryFn: ({ signal }) => orgApi.list(signal) });
  const units = org.data ?? [];
  const [pickedUnit, setPickedUnit] = useState(null);
  const unitId = pickedUnit ?? (units.some((unit) => unit.id === BASE_UNIT_ID) ? BASE_UNIT_ID : (units[0]?.id ?? null));
  const [results, setResults] = useState({});
  const [failures, setFailures] = useState({});
  const [progress, setProgress] = useState({});
  const [history, setHistory] = useState([]);
  const [clearingHistory, setClearingHistory] = useState(false);
  const successTimers = useRef({});
  const screen = useRef(null);

  const sync = useMutation({
    mutationFn: ({ kind }) => (kind === 'users' ? orgApi.vaticanSync.users(unitId) : orgApi.vaticanSync[kind]()),
    onMutate: ({ kind }) => {
      setResults((current) => ({ ...current, [kind]: null }));
      setFailures((current) => ({ ...current, [kind]: null }));
      setProgress((current) => ({ ...current, [kind]: 0 }));
    },
    onSuccess: async (result, { kind }) => {
      const summary = syncSummary(result.counts);
      setResults((current) => ({ ...current, [kind]: summary || 'לא היה מה לעדכן.' }));
      setProgress((current) => ({ ...current, [kind]: 100 }));
      setHistory((current) => [{ kind, summary: summary || 'לא היה מה לעדכן.', counts: result.counts ?? {}, at: new Date() }, ...current].slice(0, 8));
      window.clearTimeout(successTimers.current[kind]);
      successTimers.current[kind] = window.setTimeout(() => {
        setResults((current) => ({ ...current, [kind]: null }));
        setProgress((current) => ({ ...current, [kind]: 0 }));
      }, 5000);
      toast('המשיכה הושלמה.', 'ok');
      // keys.ranks sits under keys.org, so this refreshes the ranks page too
      if (kind === 'units' || kind === 'ranks') await afterOrgChange();
    },
    onError: (e, { kind }) => {
      setFailures((current) => ({ ...current, [kind]: syncErrorMessage(toApiError(e)) }));
      setProgress((current) => ({ ...current, [kind]: 0 }));
      toast(syncErrorMessage(toApiError(e)), 'bad');
    },
  });
  const running = sync.isPending ? sync.variables.kind : null;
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
  useEffect(() => {
    if (!running) return undefined;
    const timer = window.setInterval(() => {
      setProgress((current) => ({ ...current, [running]: Math.min((current[running] ?? 0) + 2, 88) }));
    }, 260);
    return () => window.clearInterval(timer);
  }, [running]);

  return (
    <div ref={screen}>
      <PageHead hideTitle title="משיכה מ-Vatican" />
      <section className="vsync-control-room" aria-label="מרכז בקרה לסנכרון Vatican">
        <div className="vs-control-top"><span className="vs-live-dot" /> <b>חדר בקרה Vatican</b><span className="vs-pulse-lines" /><small>{running ? 'סנכרון בתהליך' : 'מערכת מחוברת'}</small></div>
        {org.isError ? <ErrorNotice error={org.error} onRetry={() => void org.refetch()} title="לא ניתן לטעון את רשימת היחידות." /> : null}
        <div className="vs-control-stack">
          {SYNCS.map(({ kind, icon, title, hint }, index) => <div key={kind} className={`vs-control-row${running === kind ? ' is-running' : ''}${results[kind] ? ' is-done' : ''}${failures[kind] ? ' is-failed' : ''}`}><span className="vs-control-index">0{index + 1}</span><span className="vs-control-icon"><Icon name={icon} /></span><span className="vs-control-copy"><b>{title}</b><small>{failures[kind] || hint}</small></span>{kind === 'users' ? <Field label="יחידה"><Select className="vs-control-unit" value={unitId ?? ''} disabled={Boolean(running) || !units.length} options={units} optionLabel={(unit) => unit.name} onChange={(event) => setPickedUnit(Number(event.target.value))} /></Field> : null}<span className="vs-control-meter"><i className={results[kind] ? 'is-done' : failures[kind] ? 'is-failed' : ''} style={{ '--bar-progress': `${progress[kind] ?? 0}%` }} /></span><Button size="sm" className={`vs-control-action${running === kind ? ' is-running' : ''}${results[kind] ? ' is-done' : ''}${failures[kind] ? ' is-failed' : ''}`} icon="sync" loading={running === kind} disabled={Boolean(running) || (kind === 'users' && unitId === null)} onClick={() => sync.mutate({ kind })}>{running === kind ? 'מושך…' : results[kind] ? 'סונכרן' : failures[kind] ? 'נסה שוב' : 'סנכרן'}</Button></div>)}
        </div>
      </section>
      <SmoothSize className="vsync-history-size"><Card className="vsync-history" title="סנכרונים אחרונים" hint="היסטוריה מקומית של הסנכרונים שבוצעו בעמוד הזה"><CardBody><div className="vsync-history-toolbar"><span>{history.length ? `${history.length} סנכרונים אחרונים` : 'אין סנכרונים להצגה'}</span><Button size="sm" variant="ghost" icon="trash" disabled={!history.length || clearingHistory} onClick={clearHistory}>ניקוי היסטוריה</Button></div><div className={`vsync-history-list${clearingHistory ? ' is-clearing' : ''}${history.length ? '' : ' is-empty'}`}>{history.map((entry, index) => <div key={`${entry.kind}-${entry.at.getTime()}-${index}`} className={`vsync-history-item-shell${index === 0 ? ' is-new' : ''}`}><article className="vsync-history-item"><div className="vsync-history-head"><b>{SYNCS.find((syncItem) => syncItem.kind === entry.kind)?.title ?? entry.kind}</b><time dateTime={entry.at.toISOString()}>{entry.at.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</time></div><div className="vsync-history-details">{Object.entries(entry.counts).filter(([, count]) => Number(count) > 0).map(([key, count]) => <p key={key}>{syncCountDetail(entry.kind, key, count)}</p>)}</div></article></div>)}{!history.length ? <div className="vsync-history-empty" role="status">היסטוריית הסנכרונים ריקה כרגע.</div> : null}</div></CardBody></Card></SmoothSize>
    </div>
  );
}
