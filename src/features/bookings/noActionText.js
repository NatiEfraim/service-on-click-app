import { decisionText } from '@/lib/booking-decision';
import { STAGE_SHORT } from '@/lib/labels';

const NOT_NOW = 'אין לך פעולה זמינה בשלב הזה.';

export function noActionText(booking, { handles, routeType = false }) {
  if (booking.stage === 'closed') return 'הקריאה סגורה. אין פעולות זמינות.';
  if (routeType) return `${handles ? NOT_NOW : 'בתפקידך את/ה צופה בקריאה.'} הקריאה בשלב "${booking.stage_label}"; רק בעל התפקיד שתורו במסלול יכול להעביר אותה כעת.`;
  const waits = decisionText(booking, { sentence: true }) ?? `הקריאה ממתינה ל${STAGE_SHORT[booking.stage] || 'גורם אחר'}`;
  return `${handles ? NOT_NOW : 'בתפקידך את/ה צופה בקריאה ואינך מאשר/ת אותה.'} ${waits}, ורק בעל התפקיד שהתור שלו במסלול יכול לטפל בקריאה כעת.`;
}
