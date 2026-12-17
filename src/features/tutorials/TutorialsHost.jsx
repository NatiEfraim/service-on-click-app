'use client';

import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';
import { Chip } from '@/components/ui/Chips';
import { useToast } from '@/providers/UiProvider';
import { enterTutorialMode, exitTutorialMode, isTutorialMode } from '@/lib/tutorialMode';
import { dropTutorialUndoables, undoPending } from '@/lib/undoable';
import { createTutorialAdapter, createTutorialDb, restoreDb, snapshotDb } from './fixtures';
import { closeOverlays, routeAt, sameRoute } from './reconcile';
import { TourOverlay } from './TourOverlay';
import { markDone, markWelcomed, setTutorialsOpen, useProgress, useTutorialsOpen } from './tutorialStore';
import { GROUPS, TUTORIALS, tutorialsFor } from './tutorials';
import './tutorials.css';

const WELCOME = TUTORIALS.find((tutorial) => tutorial.id === 'welcome');

// kept across tutorial mode: who the user is (the dummy world never answers for these)
const KEEP = new Set(['me', 'catalog']);
const keep = (query) => KEEP.has(query.queryKey[0]) || (query.queryKey[0] === 'requester' && query.queryKey[1] === 'user');

/**
 * Swap every other cached answer: dummy data in, or the real data back. Screens on view keep showing what they have
 * until the new answer arrives (a refetch, not a reset: no loading state, no white flash); answers not on view are
 * dropped, so no screen opened later shows the other world's data.
 */
async function swapData(client) {
  const other = (query) => !keep(query);
  await client.cancelQueries({ predicate: other });
  client.removeQueries({ predicate: (query) => other(query) && !query.isActive() });
  await client.invalidateQueries({ predicate: other, refetchType: 'active' });
}

/** Leave the dummy world: let the tutorial's writes finish first, so none lands in the real cache after the swap. */
async function leaveDemo(client) {
  dropTutorialUndoables();
  const until = Date.now() + 6000;
  while (client.isMutating() > 0 && Date.now() < until) await new Promise((resolve) => setTimeout(resolve, 100));
  exitTutorialMode();
  await swapData(client);
}

const here = () => window.location.pathname + window.location.search;

/**
 * The "במה צריך עזרה?" picker, the running tour, and the first-visit welcome.
 * dataOptions(flow): what the dummy world borrows from the real session (a real type and unit, the status names).
 * Each step is entered in a known state: its route, no stray dialog, and on "back" the dummy data as it was then.
 */
export function TutorialsHost({ me, dataOptions = () => ({}) }) {
  const userId = me.user?.uuid ?? null;
  const progress = useProgress(userId);
  const pickerOpen = useTutorialsOpen();
  const client = useQueryClient();
  const router = useRouter();
  const toast = useToast();
  const [run, setRun] = useState(null); // { tutorial, index, returnTo, demo }
  const world = useRef(null); // { db, snaps: step index -> the dummy data when it was first entered }
  const welcomeDue = Boolean(userId) && !progress.welcomed && !run;
  const steps = useMemo(() => (run ? run.tutorial.steps(me) : []), [run?.tutorial, me]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = useCallback(
    async (tutorial) => {
      setTutorialsOpen(false);
      if (tutorial.data && undoPending()) {
        toast('יש פעולה שממתינה לשליחה. אפשר להתחיל את ההדרכה בעוד כמה שניות.', 'bad');
        return;
      }
      const returnTo = here();
      world.current = null;
      if (tutorial.data) {
        const db = createTutorialDb({ flow: tutorial.data, ...dataOptions(tutorial.data) });
        world.current = { db, snaps: new Map() };
        enterTutorialMode(createTutorialAdapter(db));
        await swapData(client);
      }
      setRun({ tutorial, index: 0, returnTo, demo: Boolean(tutorial.data) });
    },
    [client, dataOptions, toast],
  );

  useEffect(() => {
    if (!welcomeDue) return undefined;
    const timer = window.setTimeout(() => void start(WELCOME), 0);
    return () => window.clearTimeout(timer);
  }, [welcomeDue, start]);

  // entering a step: remember the dummy data as it is now, close what the step does not work in, go to its route
  const index = run?.index ?? null;
  useEffect(() => {
    if (index === null) return;
    const step = steps[index];
    if (world.current && !world.current.snaps.has(index)) world.current.snaps.set(index, snapshotDb(world.current.db));
    let cancelled = false;
    void (async () => {
      if (!step.modal) await closeOverlays();
      if (cancelled) return;
      const route = routeAt(steps, index);
      if (route && !sameRoute(here(), route)) router.replace(route, { scroll: false });
    })();
    return () => {
      cancelled = true;
    };
  }, [index, steps, router]);

  /** Moving to another step; going back also undoes what was done since (the dummy data, actions waiting to run). */
  const moveTo = useCallback(
    (next) => {
      setRun((current) => {
        if (!current || next === current.index) return current;
        if (next < current.index && world.current) {
          const snap = world.current.snaps.get(next);
          if (snap) restoreDb(world.current.db, snap);
          for (const key of [...world.current.snaps.keys()]) if (key > next) world.current.snaps.delete(key);
          dropTutorialUndoables();
          void swapData(client);
        }
        return { ...current, index: next };
      });
    },
    [client],
  );

  const arrived = useRef(false);
  const stop = useCallback(
    async (finished, goBack = true) => {
      if (!run || run.leaving) return;
      if (userId && run.tutorial.id === 'welcome') markWelcomed(userId);
      if (userId && finished) markDone(userId, run.tutorial.id);
      arrived.current = false;
      setRun((current) => (current ? { ...current, leaving: true } : current)); // the overlay fades out
      if (run.demo) {
        dropTutorialUndoables();
        await closeOverlays();
        if (goBack) router.replace(run.returnTo, { scroll: false });
        await leaveDemo(client);
      } else await new Promise((resolve) => setTimeout(resolve, 180));
      setRun(null);
      world.current = null;
    },
    [run, userId, router, client],
  );
  const stopRef = useRef(stop);
  useEffect(() => {
    stopRef.current = stop;
  });
  const exit = useCallback((finished) => void stopRef.current?.(finished), []);

  // the user left the tour's screen some other way (the browser's back button): the tour ends there
  const pathname = usePathname();
  const current = run ? steps[run.index] : null;
  const route = run?.demo ? routeAt(steps, run.index) : null;
  const routePath = route ? route.split('?')[0] : null;
  const leaving = Boolean(current?.click); // a click step's own press may navigate (opening a domain's settings)
  useEffect(() => {
    if (!routePath) {
      arrived.current = false;
      return;
    }
    if (pathname === routePath) arrived.current = true;
    else if (arrived.current && !leaving) {
      arrived.current = false;
      void stopRef.current?.(false, false);
    }
  }, [pathname, routePath, leaving]);

  // the host going away mid-tour (sign out, the requester home closing) must not keep the dummy world
  useEffect(() => () => {
    if (isTutorialMode()) void leaveDemo(client);
  }, [client]);

  const offered = tutorialsFor(me);
  return (
    <>
      {pickerOpen ? (
        <Modal title="במה צריך עזרה?" onClose={() => setTutorialsOpen(false)}>
          <div className="tut-pick">
            {GROUPS.map((group) => {
              const items = offered.filter((tutorial) => tutorial.group === group.id);
              if (!items.length) return null;
              return [
                <h3 key={group.id} className="tut-group">
                  {group.label}
                </h3>,
                ...items.map((tutorial) => (
                  <button key={tutorial.id} type="button" className="tut-pick-item" onClick={() => void start(tutorial)}>
                    <span className="tut-pick-icon">
                      <Icon name={tutorial.icon} />
                    </span>
                    <span className="tut-grow">
                      <b>{tutorial.title}</b>
                      <span className="tut-mute">{tutorial.blurb}</span>
                    </span>
                    {progress.done.includes(tutorial.id) ? <Chip tone="ok">הושלם</Chip> : null}
                  </button>
                )),
              ];
            })}
          </div>
        </Modal>
      ) : null}
      {run && steps.length ? (
        <TourOverlay key={run.tutorial.id} tutorial={run.tutorial} steps={steps} index={run.index} demo={run.demo} leaving={Boolean(run.leaving)} onIndex={moveTo} onExit={exit} />
      ) : null}
    </>
  );
}
