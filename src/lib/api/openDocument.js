import { downloadBlob } from '@/lib/export/download';
import { http } from './client';

/**
 * Opens the document behind a field's `help_url` in a new tab. An absolute address is a public page and opens as it
 * is. A relative one is the API's own (the ב"מ guidelines, GET /api/requester/infosec-guidelines) and needs the login,
 * so a bare anchor would reach it unauthenticated - it is fetched through the client instead and shown from memory.
 * When the browser refuses the late window.open (a strict popup blocker after the fetch), the file is saved instead,
 * so the user gets the document either way. Rejects (ApiError) when the fetch itself fails.
 */
export async function openHelpDocument(helpUrl, fileName = 'הנחיות.pdf') {
  if (/^https?:\/\//i.test(helpUrl)) {
    window.open(helpUrl, '_blank', 'noopener');
    return;
  }
  // a relative help_url is the API's own; the client already adds the /api prefix
  const response = await http.get(helpUrl.replace(/^\/api/, ''), { responseType: 'blob' });
  const url = URL.createObjectURL(response.data);
  // the blob is this site's own content, so the handle is kept to detect a blocked popup (null = blocked)
  const opened = window.open(url, '_blank');
  if (!opened) downloadBlob(response.data, fileName);
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
