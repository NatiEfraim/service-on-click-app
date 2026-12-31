import { ApiError } from '@/lib/api/client';

export function exportMessage(error) {
  if (!(error instanceof ApiError)) return 'ההורדה נכשלה. נסו שוב.';
  if (error.status === 503) return 'שמירת הדוח בגיבוי באחסון הקבצים נכשלה, ולכן הקובץ לא נשלח. נסו שוב בעוד כמה דקות.';
  if (error.status === 403) return 'אין לך הרשאה לייצא את הדוח.';
  if (error.status === 404) return 'הקריאה לא נמצאה, או שאינה בתחומים שמותר לך להפיק עליהם דוח.';
  if (error.status === 422) return 'אחד הסינונים אינו תקין. בדקו את התאריכים ונסו שוב.';
  return error.message || 'ההורדה נכשלה. נסו שוב.';
}
