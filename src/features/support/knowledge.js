// Public, generic help only. This demo has no backend, model, account lookup or permission-changing capability.
export const TOPICS = [
  { id: 'access', label: 'גישה והרשאות', icon: 'shield', hint: 'מסך חסום, תפקיד ויחידה', color: '#eee5f3' },
  { id: 'requests', label: 'קריאות ובקשות', icon: 'inbox', hint: 'פתיחה, חיפוש ומעקב', color: '#e2ede6' },
  { id: 'statuses', label: 'סטטוסים והכרעות', icon: 'layers', hint: 'מה קורה עם הבקשה?', color: '#f6ecd7' },
  { id: 'files', label: 'קבצים מצורפים', icon: 'clip', hint: 'תמונה או מסמך שלא נפתחו', color: '#e5edf4' },
  { id: 'connection', label: 'חיבור ותקלות', icon: 'pulse', hint: 'מסך 404, ניתוק או שגיאת שרת', color: '#f5e4df' },
  { id: 'import', label: 'ייבוא נתונים', icon: 'download', hint: 'Hatch, באקט וקבצי JSON', color: '#e7e8dc' },
];

export const QUESTIONS = [
  { id: '403', topic: 'access', title: 'מופיע לי מסך 403. מה עושים?', keywords: '403 הרשאה הרשאות גישה חסום חסימה תפקיד מפקד', answer: 'מסך 403 אומר שהחשבון שלך לא מורשה לצפות במסך שביקשת לפתוח. אני יכול להסביר את המשמעות, אבל לא להוסיף הרשאות.', steps: ['חזרו למסך הראשי ובדקו אילו שירותים זמינים בחשבון שלכם.', 'אם זה מסך שנדרש לתפקידכם, פנו למפקד המחנה או למנהל המערכת.', 'בקשו שיבדקו את התפקיד, היחידה ותחומי השירות שהוגדרו לחשבון.'], note: 'ההזדהות מתבצעת באמצעות כרטיס. ההרשאות נקבעות לפי השיוך במערכת. אין למסור את הקוד האישי של הכרטיס.', related: ['wrong-unit', 'find-request'] },
  { id: 'wrong-unit', topic: 'access', title: 'אני לא רואה את היחידה או התחום שלי', keywords: 'יחידה תחום תפקיד שיוך משתמש הרשאות', answer: 'המסכים והנתונים שמוצגים נקבעים לפי השיוך וההרשאות של המשתמש. אני לא בודק את החשבון בפועל.', steps: ['ההתחברות מתבצעת בכרטיס האישי. בקשו לבדוק את השיוך שמוגדר לכרטיס במערכת.', 'רשמו איזה תחום או יחידה חסרים לכם.', 'פנו למפקד המחנה או למנהל המערכת לבדיקת השיוך.'], related: ['403'] },
  { id: 'new-request', topic: 'requests', title: 'איך פותחים בקשה חדשה?', keywords: 'פתיחה לפתוח חדשה קריאה בקשה הזמנה טופס שירות', answer: 'פותחים בקשה דרך פורטל הבקשות של המשתמש, בהתאם לשירותים הזמינים בחשבון.', steps: ['בפורטל הבקשות, בחרו את קטגוריית השירות המתאימה.', 'מלאו את פרטי הבקשה ואת השדות המסומנים כחובה.', 'הוסיפו קבצים אם נדרש, שלחו ושמרו את מספר הבקשה שמתקבל.'], note: 'אם אתם במסך ניהול בלבד ולא רואים אפשרות פתיחה, בקשו הכוונה למסך הבקשות המתאים.', related: ['find-request', 'attachment'] },
  { id: 'find-request', topic: 'requests', title: 'אני לא מוצא את הקריאה שלי', keywords: 'חיפוש למצוא קריאה בקשה נעלמה סינון מספר סגורה פתוחה', answer: 'לפני שפונים לתמיכה, כדאי לבדוק שהקריאה לא מוסתרת בגלל סינון או מצב תצוגה.', steps: ['פתחו את רשימת הקריאות או הבקשות המתאימה לתפקיד שלכם.', 'חפשו לפי מספר הקריאה, אם הוא נמצא אצלכם.', 'נקו מסננים ובדקו גם קריאות סגורות. אם עדיין חסר מידע, פנו לבדיקת הרשאות.'], related: ['wrong-unit', 'status-meaning'] },
  { id: 'status-meaning', topic: 'statuses', title: 'מה המשמעות של סטטוס הבקשה?', keywords: 'סטטוס בטיפול התקבל ממתין אישור נדחה אושר הושלם', answer: 'הסטטוס מציין היכן הבקשה נמצאת בתהליך. השמות והשלבים משתנים לפי סוג השירות.', steps: ['פתחו את פרטי הבקשה ובדקו את הסטטוס ואת מסלול הטיפול.', '״התקבל״ מציין שהבקשה נקלטה; ״בטיפול״ מציין שהיא בתהליך טיפול.', 'סטטוס המתנה או אישור עשוי להעיד על גורם נוסף שצריך לפעול. היסטוריית הפעולות יכולה לתת הקשר.'], note: 'המדריך לא קורא את הבקשה שלכם ולא יכול לקבוע מי מטפל בה כרגע.', related: ['conflict', 'find-request'] },
  { id: 'conflict', topic: 'statuses', title: 'מה זה ״נדרשת הכרעה״?', keywords: 'הכרעה קונפליקט התנגשות אישור דחייה סטטוס אפליקציה אתר', answer: 'נוצר פער בין הסטטוס באתר לבין הסטטוס שהגיע מהאפליקציה, ולכן צריך להכריע איזה מצב לשמור.', steps: ['אם יש לכם הרשאה מתאימה, לחצו על ״להכרעה״ בפרטי הקריאה או בשורה שלה.', 'השוו בין המצב באתר למצב באפליקציה, בחרו את המצב הרצוי וכתבו נימוק.', 'אם אינכם רואים כפתור הכרעה, פנו לגורם המורשה במערכת. עד להכרעה פעולות הטיפול עשויות להיות חסומות.'], note: 'המדריך לא יכול לבחור סטטוס או לאשר קריאה בשמכם.', related: ['403', 'status-meaning'] },
  { id: 'attachment', topic: 'files', title: 'תמונה או מסמך לא נפתחים', keywords: 'תמונה תמונות קובץ קבצים pdf מסמך מצורף לפתוח צפייה', answer: 'ייתכן שהקובץ לא הושלם בהעברה, שהחיבור נקטע או שהפורמט דורש הורדה למחשב.', steps: ['בדקו אם התקלה מתרחשת בקובץ אחד או בכל הקבצים.', 'אם אפשר, נסו להוריד את הקובץ ולפתוח אותו בתוכנה המתאימה.', 'אם הקובץ עדיין חסר או פגום, העבירו לתמיכה את מספר הקריאה ושם הקובץ.'], note: 'אין צורך להעלות לכאן את המסמך עצמו. העוזר אינו מקבל קבצים.', related: ['offline', 'import-files'] },
  { id: 'offline', topic: 'connection', title: 'האינטרנט התנתק והופיע משחק', keywords: 'אינטרנט רשת חיבור ניתוק התנתק משחק רובוט offline wifi', answer: 'המשחק הוא מסך המתנה שמופיע כשהדפדפן מזהה ניתוק. המסך הקודם נשאר פתוח מאחור.', steps: ['בדקו את חיבור הרשת במחשב.', 'כשהדפדפן יזהה שהחיבור חזר, מסך ההמתנה אמור להיסגר אוטומטית.', 'אם החיבור חזר והמשחק עדיין מוצג, לחצו על ״בדיקת החיבור״.'], note: 'אין צורך לרענן מיד: כך אפשר לשמור את מצב המסך הקודם.', related: ['500', '404'] },
  { id: '500', topic: 'connection', title: 'מופיעה תקלה זמנית או שגיאה 500', keywords: '500 שרת תקלה שגיאה זמנית מערכת נפלה נכשל', answer: 'שגיאת שרת או תקלה בהצגת מסך יכולות להופיע גם כשהאינטרנט שלכם תקין.', steps: ['אם כתוב שהחיבור לרשת נותק, בדקו קודם את חיבור האינטרנט.', 'אם מדובר בתקלה בשרת או בהצגת המסך, המתינו רגע ולחצו על ״נסו שוב עכשיו״.', 'אם התקלה חוזרת, רשמו באיזה מסך היא התרחשה ומה ניסיתם לעשות ופנו לתמיכה.'], note: 'העוזר לא בודק אם השרת זמין כרגע.', related: ['offline', '404'] },
  { id: '404', topic: 'connection', title: 'הקישור מוביל לעמוד שלא נמצא', keywords: '404 כתובת קישור עמוד לא נמצא לינק url', answer: 'מסך 404 מופיע כשאין עמוד בכתובת שנפתחה. הוא לא מעיד בהכרח על בעיה בחשבון.', steps: ['בדקו שאין טעות בהקלדת הכתובת.', 'אם פתחתם סימנייה ישנה, נסו להגיע למסך דרך התפריט של האתר.', 'אם קישור מתוך האתר מוביל לשם, העתיקו את הכתובת ופנו לתמיכה.'], related: ['403', '500'] },
  { id: 'import-channel', topic: 'import', title: 'מה ההבדל בין FTP לבאקט?', keywords: 'ftp bucket באקט צוהר hatch יבוא ייבוא נתונים', answer: 'ייבוא מהבאקט קורא קבצים שכבר ממתינים בו. מסלול FTP מוסיף קודם שלב של העתקה מהצוהר אל הבאקט.', steps: ['בחרו במסלול שמתאים למקום שבו הקבצים נמצאים.', 'הפעילו את הייבוא במסך הצוהר לפי הסדר: הזמנות, קבצים מצורפים, לוג פעולות.', 'בדקו את תוצאת הפעולה. לייבוא תקין של קובץ יש גם משמעות של נתונים שנקלטו, ולא רק קובץ שנלקח.'], note: 'המידע מיועד למי שמורשה להפעיל את הצוהר. המדריך לא מפעיל ייבוא.', related: ['import-failed', 'import-files'] },
  { id: 'import-failed', topic: 'import', title: 'הייבוא נכשל או שהקובץ לא נקלט', keywords: 'ייבוא יבוא נכשל json תקין קובץ loaded import קלט', answer: 'צריך להבדיל בין כשל בהבאת קובץ מהצוהר לבין כשל בפענוח או בקליטת הנתונים. חלק מהקבצים יכולים להיקלט גם כשהריצה מדווחת על כשל.', steps: ['שמרו את הודעת התוצאה המלאה ואת שם הקובץ.', 'בדקו שהמסלול הנבחר מתאים למיקום הקובץ ושהקובץ הוא JSON תקין ובמבנה הנדרש.', 'אם התקלה נמשכת, העבירו את הפרטים למנהל המערכת לבדיקה בלוגים.'], note: 'אין לשנות נתוני אמת או להפעיל לקיחה מחדש רק כדי לבדוק, בלי להבין את ההשפעה.', related: ['import-channel', 'import-files'] },
  { id: 'import-files', topic: 'import', title: 'מה ההבדל בין b2r ל־b2r_files?', keywords: 'b2r b2r_files json files תמונות מסמכים תיקייה נתיב', answer: 'b2r מחזיקה JSON עם נתוני הזמנות ולוגים. b2r_files מחזיקה את הקבצים המצורפים עצמם, למשל תמונה או PDF.', steps: ['קובצי ה־JSON מגיעים למסלול ייבוא הנתונים.', 'התמונות והמסמכים מגיעים למסלול הקבצים המצורפים.', 'הקישור ביניהם מבוסס על שמות הקבצים שמופיעים בנתוני ההזמנה.'], related: ['import-channel', 'attachment'] },
];

export const questionById = (id) => QUESTIONS.find((question) => question.id === id);

function normalize(text) {
  return text.toLowerCase().replace(/[\u0591-\u05c7]/g, '').replace(/[^\p{L}\p{N}_]+/gu, ' ').trim();
}

export function searchAnswers(query, questions = QUESTIONS) {
  const words = normalize(query).split(/\s+/).filter((word) => word.length > 1);
  if (!words.length) return [];
  return questions.map((question) => {
    const title = normalize(question.title);
    const keywords = normalize(question.keywords);
    const score = words.reduce((sum, word) => sum + (title.includes(word) ? 3 : keywords.includes(word) ? 1 : 0), 0);
    return { question, score };
  }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score).slice(0, 4).map(({ question }) => question);
}

export function supportSummary(question) {
  return ['פנייה לתמיכה — שירות בקליק', `נושא: ${question?.title || 'בעיה שלא נמצאה עבורה תשובה מוכנה'}`, '', 'שלבי הבדיקה שהוצעו:', ...(question?.steps || []).map((step, i) => `${i + 1}. ${step}`), '', 'התוצאה: המשתמש סימן שהבעיה עדיין לא נפתרה.', 'פרטים להשלמה לפני הפנייה: מספר קריאה (אם רלוונטי), המסך והודעת השגיאה.'].join('\n');
}

// Help visibility only; actual actions are still authorized by the server.
export function supportKnowledge(me, { requester = false } = {}) {
  const can = (capability) => me?.capabilities?.[capability] === true;
  const allowed = (question) => {
    if (!question || (!requester && !me)) return false;
    if (question.topic === 'import') return !requester && Boolean(me?.is_super_admin) && !me?.is_handler_only;
    if (question.id === 'new-request') return requester;
    if (question.id === 'conflict') return !requester && can('sync.operate');
    return true;
  };
  const questions = QUESTIONS.filter(allowed).map((question) => {
    const result = { ...question, related: question.related?.filter((id) => allowed(QUESTIONS.find((entry) => entry.id === id))) };
    if (requester && question.id === 'find-request') result.steps = ['פתחו את ״הקריאות שלי״ בפורטל.', 'חפשו לפי מספר הקריאה או השירות המבוקש.', 'בדקו את המסננים ואת מצב הבקשה. אם הקריאה חסרה, פנו לתמיכה עם מספרה.'];
    if (requester && question.id === 'status-meaning') result.steps = ['פתחו את ״הקריאות שלי״ ובחרו את הבקשה.', 'בדקו את הסטטוס המוצג בפרטי הבקשה.', 'אם נדרשת הבהרה לגבי ההמשך, פנו לגורם המטפל עם מספר הבקשה.'];
    return result;
  });
  const topics = TOPICS.filter((topic) => questions.some((question) => question.topic === topic.id)).map((topic) => topic.id === 'statuses' && !can('sync.operate') ? { ...topic, label: 'סטטוס הבקשה' } : topic);
  return { topics, questions, questionById: (id) => questions.find((question) => question.id === id), search: (query) => searchAnswers(query, questions) };
}
