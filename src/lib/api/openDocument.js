import { http } from './client';

/**
 * The document behind a field's `help_url`. An absolute address is a public page: it opens in a new tab and null is
 * returned. A relative one is the API's own (the ב"מ guidelines, GET /api/requester/infosec-guidelines) and needs the
 * login, so a bare anchor would reach it unauthenticated - it is fetched through the client and returned as an object
 * URL for the form's popup (a dialog with an <iframe>); the caller revokes the URL when the popup closes.
 * Rejects (ApiError) when the fetch itself fails.
 */
export async function loadHelpDocument(helpUrl) {
  if (/^https?:\/\//i.test(helpUrl)) {
    window.open(helpUrl, '_blank', 'noopener');
    return null;
  }
  // a relative help_url is the API's own; the client already adds the /api prefix
  const response = await http.get(helpUrl.replace(/^\/api/, ''), { responseType: 'blob' });
  return URL.createObjectURL(response.data);
}
