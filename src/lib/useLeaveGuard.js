'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useConfirm } from '@/providers/UiProvider';

/** The question asked before unsaved changes are lost (the same words as FormDialog's). */
const LEAVE_QUESTION = {
  title: 'לצאת בלי לשמור?',
  body: 'השינויים שעשיתם כאן לא נשמרו ויאבדו.',
  confirmLabel: 'יציאה בלי שמירה',
  cancelLabel: 'המשך עריכה',
  tone: 'danger',
};

/**
 * Warns before unsaved changes are lost while `dirty`: closing or reloading the tab (the browser's own prompt), and a
 * click on a link inside the app (the console's confirm dialog, then the navigation). Returns `confirmLeave()`, a promise
 * of true when leaving is fine (nothing unsaved, or the person agreed), for exits that are not links, such as a tab switch.
 * `question` replaces the dialog's words where "unsaved changes are lost" would not be true (keep it a constant).
 */
export function useLeaveGuard(dirty, question = LEAVE_QUESTION) {
  const confirm = useConfirm();
  const router = useRouter();
  const dirtyRef = useRef(dirty);
  const asking = useRef(false);
  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const confirmLeave = useCallback(async () => {
    if (!dirtyRef.current) return true;
    if (asking.current) return false;
    asking.current = true;
    try {
      return await confirm(question);
    } catch {
      // the question could not be asked: stay, and let the next try ask again
      return false;
    } finally {
      asking.current = false;
    }
  }, [confirm, question]);

  useEffect(() => {
    if (!dirty) return undefined;
    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    // capture, so the check runs before Next's <Link> navigates
    const onClick = (event) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (!link || (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      event.preventDefault();
      event.stopPropagation();
      void confirmLeave().then((ok) => {
        if (!ok) return;
        dirtyRef.current = false;
        router.push(url.pathname + url.search + url.hash);
      });
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty, confirmLeave, router]);

  return confirmLeave;
}
