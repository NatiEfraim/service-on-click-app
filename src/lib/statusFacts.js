import { ApiError } from '@/lib/api/client';

// A request that never got an answer (fetch threw) or a server-side failure (5xx).
export function isConnectionError(error) {
  if (error instanceof ApiError) return error.status === 0 || error.status >= 500;
  return error instanceof TypeError && /fetch|network/i.test(error.message ?? '');
}

// The rows the 500 sheet can honestly show for an error: whether the server answered, and its own message if it sent one.
export function connectionFacts(error) {
  if (error instanceof ApiError && error.status > 0) {
    return [
      { label: 'חיבור לשרת', value: `השרת החזיר שגיאה (${error.status})`, tone: 'bad' },
      { label: 'הודעת השרת', value: error.message || null },
    ];
  }
  return [{ label: 'חיבור לשרת', value: 'לא זמין', tone: 'bad' }];
}
