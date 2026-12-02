import { http } from './client';

export async function loadHelpDocument(helpUrl) {
  if (/^https?:\/\//i.test(helpUrl)) {
    window.open(helpUrl, '_blank', 'noopener');
    return null;
  }
  const response = await http.get(helpUrl.replace(/^\/api/, ''), { responseType: 'blob' });
  return URL.createObjectURL(response.data);
}
