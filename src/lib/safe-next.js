export function safeNext(raw, origin) {
  if (!raw || !raw.startsWith('/')) return '/';
  try {
    const url = new URL(raw, origin);
    if (url.origin !== origin) return '/';
    const path = `${url.pathname}${url.search}${url.hash}`;
    return url.pathname.startsWith('/login') ? '/' : path;
  } catch {
    return '/';
  }
}
