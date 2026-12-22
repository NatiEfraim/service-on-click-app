import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useEffectEvent, useRef } from 'react';
import { getData } from '@/lib/api/client';

const ROOT = '/bookings-super-admin-management/vatican/sync-runs';
export const runIsBusy = (run) => !['completed', 'failed'].includes(run.status);
export const runProgress = (run) => run.status === 'failed' ? 0 : run.progress == null ? null : Math.max(0, Math.min(run.status === 'completed' ? 100 : 99, run.progress));
export function runLabel(run) {
  const phase = { queued: 'ממתין בתור ל-worker', fetching: 'מושך נתונים', processing: 'מעבד נתונים', finalizing: 'מסיים' }[run.status] ?? run.status;
  return [phase, runProgress(run) == null ? null : `${runProgress(run)}%`, run.total == null ? null : `${run.processed ?? 0}/${run.total}`].filter((value) => value != null).join(' · ');
}
const QUERY_KEY = ['org', 'vatican-sync-runs'];
export const TERMINAL_LIMIT = 16;

// Retain known IDs when the active list drops terminal runs, so their final result is fetched.
export async function pollVaticanRuns(known, signal) {
  const active = await getData(`${ROOT}/active`, undefined, signal);
  for (const run of active) known.set(run.id, run);
  await Promise.all([...known.values()].filter(runIsBusy).map(async (run) => {
    const latest = await getData(`${ROOT}/${encodeURIComponent(run.id)}`, undefined, signal);
    known.set(latest.id, latest);
  }));
  const result = [...known.values()];
  result.filter((run) => !runIsBusy(run)).slice(0, -TERMINAL_LIMIT).forEach((run) => known.delete(run.id));
  return result;
}

export function useVaticanRuns(onRun) {
  const known = useRef(new Map());
  const client = useQueryClient();
  const notify = useEffectEvent(onRun);
  const query = useQuery({
    queryKey: QUERY_KEY,
    queryFn: ({ signal }) => pollVaticanRuns(known.current, signal),
    // poll only while a run is going (or the last check failed); otherwise the check on opening the screen is enough
    refetchInterval: ({ state }) => (state.status === 'error' || state.data?.some(runIsBusy) ? 2000 : false),
    refetchOnMount: 'always',
    refetchOnReconnect: 'always',
  });
  useEffect(() => { query.data?.forEach((run) => notify(run)); }, [query.data]);
  return { ...query, track: (run) => {
    known.current.set(run.id, run);
    client.setQueryData(QUERY_KEY, (current = []) => [...current.filter((item) => item.id !== run.id), run]);
    void query.refetch();
  } };
}
