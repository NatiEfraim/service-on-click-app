import { ApiError } from '@/lib/api/client';

export function isConnectionError(error) {
  if (error instanceof ApiError) return error.status === 0 || error.status >= 500;
  return error instanceof TypeError && /fetch|network/i.test(error.message ?? '');
}

export function connectionFacts(error) {
  if (error instanceof ApiError && error.status > 0) {
    return [
      { label: 'חיבור לשרת', value: `השרת החזיר שגיאה (${error.status})`, tone: 'bad' },
      { label: 'הודעת השרת', value: error.message || null },
    ];
  }
  return [{ label: 'חיבור לשרת', value: 'לא זמין', tone: 'bad' }];
}
