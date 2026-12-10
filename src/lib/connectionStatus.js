/** Observe browser connectivity only. A server 500 is not evidence that the user's internet disconnected. */
export function watchBrowserConnection(onChange, {
  target = window,
  readOnline = () => navigator.onLine !== false,
} = {}) {
  let stopped = false;
  const publish = (online) => { if (!stopped) onChange(online); return online; };
  const offline = () => publish(false);
  const online = () => publish(true);
  const check = () => publish(readOnline());
  target.addEventListener('offline', offline);
  target.addEventListener('online', online);
  check();
  return {
    check,
    stop() {
      stopped = true;
      target.removeEventListener('offline', offline);
      target.removeEventListener('online', online);
    },
  };
}
