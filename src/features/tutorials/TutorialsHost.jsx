'use client';

import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { Icon } from '@/components/ui/Icon';
import { Chip } from '@/components/ui/Chips';
import { useToast } from '@/providers/UiProvider';
import { DIALOG_EXIT_MS } from '@/lib/motion';
import { dropTutorialUndoables, runTutorialUndoables, undoPending } from '@/lib/undoable';
import { createDemoWorld, settle } from './demoWorld';
import { createTutorialAdapter, createTutorialDb, restoreDb, snapshotDb } from './fixtures';
import { closeOverlays, endTour, realRoute, routeAt, sameRoute, undoNeeded } from './reconcile';
import { TourOverlay } from './TourOverlay';
import { markDone, markWelcomed, setTutorialsOpen, useProgress, useTutorialsOpen } from './tutorialStore';
import { GROUPS, TUTORIALS, tutorialsFor } from './tutorials';
import './tutorials.css';

const BACK_MS = 1200; // the most the cover waits for the page the tour returns to

const WELCOME = TUTORIALS.find((tutorial) => tutorial.id === 'welcome');

const here = () => window.location.pathname + window.location.search;
const origin = () => realRoute(here()); // where a tour returns to: never a dummy booking left in the address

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
  const runRef = useRef(null); // the same, as of now (moves and the exit must not act on an older one)
  const entering = useRef(null); // the way into the dummy world, while it lasts: an exit waits for it
  const mounted = useRef(false); // the way in is long: a host gone meanwhile must not turn the dummy world on
  const world = useRef(null); // { db, demo: the query cache in and out (demoWorld.js), snaps: step index -> the dummy data when it was first entered }
  const welcomeDue = Boolean(userId) && !progress.welcomed && !run;
  const steps = useMemo(() => (run ? run.tutorial.steps(me) : []), [run?.tutorial, me]); // eslint-disable-line react-hooks/exhaustive-deps

  const apply = useCallback((next) => {
    runRef.current = next;
    setRun(next);
  }, []);

  const start = useCallback(
    async (tutorial) => {
      setTutorialsOpen(false);
      if (runRef.current || entering.current) return;
      if (!tutorial.data) {
        world.current = null;
        apply({ tutorial, index: 0, returnTo: origin(), demo: false });
        return;
      }
      const busy = () => toast('יש פעולה שממתינה לשליחה. אפשר להתחיל את ההדרכה בעוד כמה שניות.', 'bad');
      if (undoPending()) {
        busy();
        return;
      }
      const demo = createDemoWorld(client);
      const enter = async () => {
        if (!(await settle(client))) return false;
        if (!mounted.current) return false;
        const db = createTutorialDb({ flow: tutorial.data, ...dataOptions(tutorial.data), ...(tutorial.options?.(me) ?? {}) });
        world.current = { db, demo, snaps: new Map() };
        // the tour veils the page at once, so the real rows are not seen turning into dummy ones
        apply({ tutorial, index: 0, returnTo: origin(), demo: true, preparing: true });
        return demo.enter((session) => createTutorialAdapter(Object.assign(db, { session })), { allowed: () => mounted.current });
      };
      entering.current = enter();
      let refused = null;
      try {
        if (!(await entering.current)) refused = busy;
        else if (runRef.current && !runRef.current.leaving) apply({ ...runRef.current, preparing: false });
      } catch (error) {
        console.error('tutorial start', error);
        await demo.leave().catch((failure) => console.error('tutorial start', failure));
        refused = () => toast('לא ניתן לפתוח את ההדרכה כרגע. נסו שוב.', 'bad');
      } finally {
        entering.current = null;
      }
      // the dummy world was not opened: no tour over a page it does not own
      if (refused && mounted.current) {
        const { returnTo } = runRef.current ?? {};
        if (returnTo && !sameRoute(here(), returnTo)) router.replace(returnTo, { scroll: false });
        world.current = null;
        apply(null);
        refused();
      }
    },
    [client, router, dataOptions, toast, me, apply],
  );

  // no tour running: a dummy id left in the address (a tour cut short, the browser's history) is taken out of it
  const searchKey = useSearchParams().toString();
  useEffect(() => {
    if (run || entering.current) return;
    const real = realRoute(here());
    if (!sameRoute(here(), real)) router.replace(real, { scroll: false });
  }, [run, searchKey, router]);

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
      if (!route || sameRoute(here(), route)) return;
      // another query of the same page: the address alone changes, without a trip to the server
      if (route.split('?')[0] === window.location.pathname) window.history.replaceState(null, '', route);
      else router.replace(route, { scroll: false });
    })();
    return () => {
      cancelled = true;
    };
  }, [index, steps, router]);

  /**
   * Moving to another step. Going back over a press also undoes what was done since (the dummy data, actions waiting to
   * run); over steps that are only read there is nothing to undo, and the screens are left as they are.
   */
  const stepsRef = useRef(steps);
  useEffect(() => {
    stepsRef.current = steps;
  });
  const moveTo = useCallback(
    (next) => {
      const current = runRef.current;
      if (!current || current.leaving || next === current.index) return;
      if (world.current) {
        const { db, demo, snaps } = world.current;
        if (next < current.index) {
          if (undoNeeded(stepsRef.current, current.index, next)) {
            dropTutorialUndoables();
            if (snaps.has(next)) restoreDb(db, snaps.get(next));
            demo.refresh();
          }
          for (const key of [...snaps.keys()]) if (key > next) snaps.delete(key);
        } else {
          if (!stepsRef.current[current.index].click) runTutorialUndoables(); // read and passed on: what was done before it is not left waiting
          if (stepsRef.current[next]?.after) snaps.set(current.index, snapshotDb(db)); // the press only opened something: coming back here finds the data as it is now
        }
      }
      apply({ ...current, index: next });
    },
    [apply],
  );

  const arrived = useRef(null); // the route path the current step reached
  const stop = useCallback(
    async (finished) => {
      const ending = runRef.current;
      if (!ending || ending.leaving) return;
      if (userId && ending.tutorial.id === 'welcome') markWelcomed(userId);
      if (userId && finished) markDone(userId, ending.tutorial.id);
      arrived.current = null;
      apply({ ...ending, leaving: true }); // no more moves; the overlay stays until it fades
      await endTour({
        demo: ending.demo,
        fade: () => {
          if (runRef.current) apply({ ...runRef.current, fading: true });
          return new Promise((resolve) => setTimeout(resolve, DIALOG_EXIT_MS));
        },
        closeDialogs: async () => {
          await entering.current?.catch(() => {}); // left before the dummy world was open: it opens first, then closes
          dropTutorialUndoables();
          await closeOverlays();
        },
        leave: () => world.current?.demo.leave(),
        goBack: async () => {
          if (sameRoute(here(), ending.returnTo)) return;
          router.replace(ending.returnTo, { scroll: false });
          const until = Date.now() + BACK_MS;
          while (!sameRoute(here(), ending.returnTo) && Date.now() < until) await new Promise((resolve) => setTimeout(resolve, 30));
          await new Promise((resolve) => setTimeout(resolve, 60)); // its first render
        },
        done: () => {
          world.current = null;
          apply(null);
        },
        onError: (error) => console.error('tutorial exit', error),
      });
    },
    [userId, router, apply],
  );
  const stopRef = useRef(stop);
  useEffect(() => {
    stopRef.current = stop;
  });
  const exit = useCallback((finished) => void stopRef.current?.(finished), []);

  // the user left the tour's screen some other way (the browser's back button): the tour ends, back where it started.
  // Only once the step's own screen was reached (arrived is per route), and not on a click step, whose press may
  // itself navigate (opening a domain's settings), nor on a step that keeps whatever route the clicks made.
  const pathname = usePathname();
  const current = run ? steps[run.index] : null;
  const route = run?.demo && !run.leaving ? routeAt(steps, run.index) : null;
  const routePath = route ? route.split('?')[0] : null;
  const follows = Boolean(current?.click);
  useEffect(() => {
    if (!routePath) {
      arrived.current = null;
      return;
    }
    if (pathname === routePath) arrived.current = routePath;
    else if (arrived.current === routePath && !follows) {
      arrived.current = null;
      void stopRef.current?.(false);
    }
  }, [pathname, routePath, follows]);

  // the host going away mid-tour (sign out, the requester home closing) must not keep the dummy world
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      world.current?.demo.leave().catch((error) => console.error('tutorial exit', error));
    };
  }, []);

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
        <TourOverlay key={run.tutorial.id} tutorial={run.tutorial} steps={steps} index={run.index} demo={run.demo} leaving={Boolean(run.leaving)} fading={Boolean(run.fading)} preparing={Boolean(run.preparing)} onIndex={moveTo} onExit={exit} />
      ) : null}
    </>
  );
}
