export const NO_STATEMENT = 'לא קיימת הצהרה';

export const statementFromServer = (text) => (!text || text.trim() === NO_STATEMENT ? '' : text);

const ALLOWED = /^[\p{Script=Hebrew}A-Za-z0-9\s,.:!@%*$(){}[\]/|\\\-'"]$/u;

export function forbiddenChars(text) {
  return [...new Set([...text].filter((char) => !ALLOWED.test(char)))];
}

export function statementError(text, active) {
  if (active && text.trim() === '') return 'להצהרה פעילה חייב להיות נוסח.';
  const bad = forbiddenChars(text);
  if (bad.length) return `התווים הבאים אינם מותרים בהצהרה: ${bad.join(' ')}   (מותרים אותיות, ספרות, רווחים והסימנים , . : ! @ % * $ ( ) { } [ ] / | \\ - ' ")`;
  return null;
}
