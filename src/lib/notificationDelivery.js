// Resolve asynchronous request details only while the originating session/effect is still current.
export async function deliverNotification(describe, create, signal, allowed) {
  const description = await describe();
  if (signal.aborted || !allowed()) return;
  const notification = create(description);
  const close = () => notification.close();
  signal.addEventListener('abort', close, { once: true });
  notification.addEventListener('close', () => signal.removeEventListener('abort', close), { once: true });
}
