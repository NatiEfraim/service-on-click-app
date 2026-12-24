import { hashKey } from '@tanstack/react-query';
import { keys } from '@/lib/api/keys';
import { enterTutorialMode, exitTutorialMode, isTutorialMode } from '@/lib/tutorialMode';
import { dropTutorialUndoables, undoPending } from '@/lib/undoable';

/*
 * The query cache on the way into the dummy world and back. Who the user is (SESSION) stays real all through: a screen
 * may refetch it during a tour (a permissions save, a Vatican sync), and is then answered with the real data. Every
 * other answer is dummy inside the tour, and none of them is left once it ends.
 */

const USER_KEY = ['requester', 'user'];
const SESSION = { me: keys.me, catalog: keys.catalog, user: USER_KEY };
const SETTLE_MS = 6000;

/** Waits until no write is under way (a real one must not land inside the dummy world, nor a dummy one outside it). */
export async function settle(client, limit = SETTLE_MS) {
  const until = Date.now() + limit;
  while (client.isMutating() > 0 && Date.now() < until) await new Promise((resolve) => setTimeout(resolve, 100));
  return client.isMutating() === 0;
}

export function createDemoWorld(client) {
  let session = []; // [{ hash, key, data, stale }], as it was on entry
  let real = []; // the other real answers: [key, data]
  let entered = false;
  const other = (query) => !session.some(({ hash }) => hash === query.queryHash);
  const refresh = () => client.invalidateQueries({ predicate: other, refetchType: 'active' });

  return {
    /**
     * Into the dummy world. The real answers are kept aside, answers of screens not on view are dropped, and the
     * screen on view refetches in place: it keeps what it shows until the dummy answer arrives (the tour veils it).
     * Resolves to false, with nothing changed, when it is not safe to enter: a real action still waits or is being
     * sent, or allowed() says no (the host went away meanwhile).
     */
    async enter(makeAdapter, { allowed = () => true, limit } = {}) {
      const free = () => allowed() && !isTutorialMode() && !undoPending() && client.isMutating() === 0;
      if (!(await settle(client, limit)) || !free()) return false;
      await client.cancelQueries();
      if (!free()) {
        // what was cancelled goes on
        void client.refetchQueries({ type: 'active', predicate: (query) => query.state.data === undefined || query.state.isInvalidated });
        return false;
      }
      const cache = client.getQueryCache();
      const held = Object.entries(SESSION).map(([name, key]) => [name, cache.find({ queryKey: key, exact: true })]).filter(([, query]) => query?.state.data !== undefined);
      session = held.map(([, query]) => ({ hash: query.queryHash, key: query.queryKey, data: query.state.data, stale: query.state.isInvalidated }));
      real = client.getQueriesData({ predicate: other }).filter(([, data]) => data !== undefined);
      enterTutorialMode(makeAdapter(Object.fromEntries(held.map(([name, query]) => [name, query.state.data]))));
      entered = true;
      client.removeQueries({ predicate: (query) => other(query) && query.getObserversCount() === 0 });
      await refresh();
      return true;
    },

    /** A step went back: the dummy data changed under the screens; they refresh in place (no loading state). */
    refresh: () => void refresh(),

    /**
     * Back to the real world: the tour's writes finish first (none lands in the real cache later), then the real
     * answers kept on entry are put back at once and refresh in place. An answer that has no real one is dropped; on
     * a screen still on view it starts over, so it never shows dummy data, also when the server does not answer.
     */
    async leave() {
      if (!entered) return;
      entered = false;
      try {
        dropTutorialUndoables();
        await settle(client);
      } finally {
        exitTutorialMode();
      }
      await client.cancelQueries();
      for (const { key, data } of session) client.setQueryData(key, data);
      const kept = new Set(real.map(([key]) => hashKey(key)));
      const dummy = (query) => other(query) && !kept.has(query.queryHash);
      // all are emptied before any is dropped: a list on its way to a new search still shows the one before it
      const restart = client.resetQueries({ predicate: dummy });
      client.removeQueries({ predicate: (query) => dummy(query) && query.getObserversCount() === 0 });
      for (const [key, data] of real) client.setQueryData(key, data);
      void restart.catch(() => {});
      void client.invalidateQueries({ predicate: (query) => other(query) && !dummy(query), refetchType: 'active' });
      for (const { key, stale } of session) if (stale) void client.invalidateQueries({ queryKey: key, exact: true });
    },
  };
}
