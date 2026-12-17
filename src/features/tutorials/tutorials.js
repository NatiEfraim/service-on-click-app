import { buildNav, canAct, isCommander } from '@/lib/nav';
import { FIELD, REQUEST_TYPE_ID, tutorialUuid } from './fixtures';
import { backFrom } from './reconcile';

/*
 * Tutorials as data. They run on the real screens; `data` names the dummy world they need (fixtures.js), and while
 * one runs every API request is answered from it (lib/tutorialMode.js). Each step:
 *  route     – the real URL this step needs (inherited by the next steps); the page is brought there on entering it
 *  keepRoute – from this step on the URL is whatever the user's clicks made (e.g. a settings page of a real domain)
 *  target    – a data-tour key on a real element, or a CSS selector (null: no spotlight, bubble centred)
 *  click     – the step waits for a click on the target instead of "הבא"
 *  until     – the step moves on by itself once this turns true (e.g. a field was filled in)
 *  modal     – the step works inside a dialog; any other step closes stray dialogs first
 *  after     – the step needs what an earlier click opened (a dialog, a form's summary): going back passes over it,
 *              and when that state is gone the tour returns to the click that opens it
 *  ensure    – brings the page to this step's state before it is shown (e.g. leaves a form's summary)
 * Round 3: add an entry to TUTORIALS and data-tour keys on the screens it walks through.
 */

const NAV_HELP = {
  start: 'דף הבית: כאן פותחים קריאה חדשה ורואים את הקריאות שפתחת.',
  home: 'מסך ראשי: תמונת מצב של התחומים שלך, כמה ממתין ואיפה יש עיכוב.',
  requests: 'קריאות: כל הקריאות שבאחריותך. המספר מראה כמה ממתינות לך.',
  reports: 'דו"חות: נתונים לפי תקופה, תחום ויחידה.',
  manage: 'ניהול: תחומי שירות, משתמשים והרשאות והגדרות המערכת.',
  domains: 'תחומי שירות: מסלול האישור, הטופס ויעד הטיפול של התחום.',
  users: 'משתמשים והרשאות: שיבוץ תפקידים ומחלקות.',
  audit: 'היסטוריית שינויים: מי שינה מה ומתי.',
  mine: 'הקריאות שלי: כל הקריאות שפתחת והסטטוס של כל אחת.',
  sync: 'סנכרון עם האפליקציה: מצב העברת הנתונים מול האפליקציה.',
};

export function canRequest(me) {
  return !me.is_handler_only;
}

export function canClose(me) {
  return Boolean(me.is_super_admin || me.is_handler_only || isCommander(me) || (me.permissions ?? []).some((permission) => /^(admin|admin_ict|ict_handler)_\d+$/.test(permission)));
}

/** The screen is in this user's menu (the same rules as the top bar). */
export function navHas(me, id) {
  if (me.requesterOnly) return false;
  return buildNav(me).some((entry) => entry.id === id || (entry.kind === 'group' && entry.items.some((item) => item.id === id)));
}

const REQUESTER_MENU = [
  { kind: 'link', id: 'start', label: 'דף הבית' },
  { kind: 'link', id: 'mine', label: 'הקריאות שלי' },
  { kind: 'action', id: 'tutorials', label: 'מדריכים' },
];

/** The menu the user really has: a requester-only profile ({ requesterOnly: true }) has the requester home header. */
export function menuFor(me) {
  return me.requesterOnly ? REQUESTER_MENU : buildNav(me);
}

/** A step's target as a selector: a bare key means the data-tour attribute. */
export function targetSelector(target) {
  if (!target) return null;
  return /^[\w-]+$/.test(target) ? `[data-tour="${target}"]` : target;
}

function welcomeSteps(me) {
  const menu = menuFor(me).filter((entry) => entry.kind !== 'action');
  return [
    { target: '.topbar .brand', text: 'ברוך הבא! בסיור קצר נכיר את התפריט. אפשר לדלג בכל רגע.' },
    ...menu.map((entry) => ({ target: `nav-${entry.id}`, text: NAV_HELP[entry.id] ?? entry.label })),
    { target: 'nav-tutorials', text: 'צריך עזרה? כאן ב"מדריכים" יש הדרכה מעשית לכל פעולה, על המסכים האמיתיים ועם נתוני דמה.' },
  ];
}

const valueOf = (selector) => String(document.querySelector(selector)?.value ?? '').trim();
const filled = (selector, pattern) => () => pattern.test(valueOf(selector));
const leaveSummary = () => document.querySelector('[data-tour="rq-edit"]')?.click();

const FORM = `/?type=${REQUEST_TYPE_ID}`;
const REQUEST_STEPS = [
  { route: '/', target: '.rq-topics', text: 'כאן בוחרים את נושא הקריאה. נפתח קריאה חדשה, על המסך האמיתי. הנתונים כאן לדוגמה ושום דבר לא נשלח.' },
  { target: `type-${REQUEST_TYPE_ID}`, text: 'בוחרים את סוג הקריאה. לחץ על "ציוד מחשוב".', click: true },
  { route: FORM, target: `#rq-${FIELD.personalNumber}`, text: 'הקלד מספר אישי, למשל 0000001.', until: filled(`#rq-${FIELD.personalNumber}`, /^\d{7,9}$/), ensure: leaveSummary },
  { target: 'field-full_name', text: 'השם והדרגה מתמלאים לבד לפי המספר האישי. כדאי לוודא שהם נכונים.', after: true, ensure: leaveSummary },
  { target: 'field-department', text: 'המחלקה מתמלאת לבד, ואפשר לבחור אחרת אם צריך.', after: true, ensure: leaveSummary },
  { target: 'request-files', text: 'כאן מצרפים קבצים, למשל אישור או תמונה.', after: true, ensure: leaveSummary },
  { target: 'rq-review', text: 'הכול מוכן. לחץ על "המשך לסיכום".', click: true, after: true, ensure: leaveSummary },
  { target: 'rq-send', text: 'בודקים את הסיכום ולוחצים "שלח בקשה".', click: true, after: true },
  { keepRoute: true, target: '.drawer[role="dialog"] header', text: 'הקריאה נשלחה! היא מופיעה ב"הקריאות שלי", וכאן רואים את הסטטוס והפרטים שלה. (בהדרכה שום דבר לא נשמר.)', after: true },
];

const SERIAL = [24001182, 24001179, 24001176];
const LIST = '/requests?view=open';
const CARD = `${LIST}&booking=${tutorialUuid(1)}`;
const picked = (serial) => () => document.querySelector(`[data-tour="pick-${serial}"]`)?.checked === true;

const HANDLE_STEPS = [
  { route: LIST, target: '.tickets', text: 'זו רשימת הקריאות. נטפל בקריאות על המסך האמיתי. הקריאות כאן לדוגמה ושום דבר לא נשמר.' },
  { target: '.toolbar .seg', text: 'בוחרים תצוגה. "ממתינות לי" מציגה רק את מה שמחכה להחלטה שלך.' },
  { target: '#requests-q', text: 'אפשר לחפש לפי מספר קריאה, מספר אישי או שם.' },
  { target: 'filters-toggle', text: 'לחץ על "סינון" כדי לסנן לפי תחום, שלב, סטטוס ותאריך.', click: true },
  { target: '.requests-filters', text: 'בוחרים כאן את הסינון. הרשימה מתעדכנת מיד.', after: true },
  { target: `ticket-open-${SERIAL[0]}`, text: 'לחץ על הקריאה כדי לפתוח את הכרטיס שלה.', click: true },
  { route: CARD, target: 'route', text: 'המסלול מראה מי כבר אישר, איפה הקריאה עכשיו ומי הבא בתור.' },
  { target: 'drawer-act-18', text: 'ב"דחייה" חובה לכתוב סיבה, והמבקש יראה אותה.' },
  { target: 'drawer-act-17', text: 'הכול תקין? לחץ על "אישור והעברה לגורם המטפל".', click: true },
  { target: 'dialog-submit', text: 'אפשר להוסיף הערה. לחץ שוב על "אישור והעברה לגורם המטפל" כדי לאשר.', click: true, modal: true, after: true },
  { target: 'route', text: 'יש כמה שניות לבטל בהודעה, ואז הקריאה מאושרת ועוברת לגורם המטפל.' },
  { route: LIST, target: `.ticket:has([data-tour="pick-${SERIAL[1]}"]) .cbx`, text: 'כמה קריאות דומות? סמן את הקריאה הזו.', until: picked(SERIAL[1]) },
  { target: `.ticket:has([data-tour="pick-${SERIAL[2]}"]) .cbx`, text: 'ועכשיו גם את זו.', until: picked(SERIAL[2]), after: true },
  { target: '.bulk-bar-row', text: 'הפעולה שתבחר כאן תחול על כל הקריאות שסימנת.', after: true },
];

const CLOSE_STEPS = [
  { route: LIST, target: '.tickets', text: 'זו רשימת הקריאות. נעבור על טיפול בקריאה עד הסגירה שלה. הקריאות כאן לדוגמה ושום דבר לא נשמר.' },
  { target: `ticket-open-${SERIAL[0]}`, text: 'לחץ על הקריאה כדי לפתוח אותה.', click: true },
  { route: CARD, target: 'drawer-act-19', text: 'מחכים למישהו מחוץ ליחידה? לחץ "העבר לממתין לגורם חיצוני".', click: true },
  { target: 'dialog-submit', text: 'לחץ שוב כדי לאשר את המעבר.', click: true, modal: true, after: true },
  { target: 'route', text: 'אחרי כמה שניות הסטטוס מתעדכן ל"ממתין לגורם חיצוני" והקריאה נשארת באותו שלב.' },
  { target: 'drawer-act-8', text: 'חסר קובץ מהמבקש? "העבר לממתין לקבצים מהלקוח".' },
  { target: 'drawer-act-7', text: '"ביטול קריאה" כשאין צורך לטפל. חובה לכתוב סיבה.' },
  { target: 'drawer-act-5', text: 'הטיפול הסתיים? לחץ "סיום קריאה".', click: true },
  { target: 'dialog-submit', text: 'לחץ שוב על "סיום קריאה" כדי לסגור.', click: true, modal: true, after: true },
  { target: 'route', text: 'עוד רגע הקריאה נסגרת והמבקש מקבל עדכון. כל הכבוד!' },
];

const USERS_STEPS = [
  { route: '/manage/users', target: '.toolbar .search', text: 'מחפשים משתמש לפי שם או מספר אישי. האנשים כאן לדוגמה ושום דבר לא נשמר.' },
  { target: '.toolbar .seg', text: '"בעלי תפקידים" מציג מי שיש לו תפקיד; "כל המשתמשים" את כולם.' },
  { target: 'people-details', text: 'לחץ "פרטים" כדי לפתוח את פרטי המשתמש.', click: true },
  { target: 'department-field', text: 'כאן משנים מחלקה (וטלפון או דרגה כשאין מ-Vatican). בחר מחלקה אחרת.', modal: true, after: true },
  { target: 'dialog-submit', text: 'לחץ "שמירה".', click: true, modal: true, after: true },
  { target: 'people-permissions', text: 'לחץ "הרשאות" כדי לשבץ או להסיר תפקיד.', click: true },
  { target: '.modal .mb', text: 'מסמנים או מבטלים תפקיד בכל תחום. רמ"ד תו"ב דורש מחלקה המשותפת לאפליקציה; בלעדיה מופיעה הודעה, ואת המחלקה בוחרים ב"פרטי משתמש".', modal: true, after: true },
  { target: '.modal footer', text: 'שמירה דורשת סיבה. לחץ "שמירה" או "ביטול".', click: true, modal: true, after: true },
  { target: 'new-user', text: 'עכשיו נוסיף משתמש חדש. לחץ "משתמש חדש".', click: true },
  { target: '.modal input[inputmode="numeric"]', text: 'הקלד מספר אישי, למשל 0000099. הפרטים יגיעו מ-Vatican.', until: filled('.modal input[inputmode="numeric"]', /^\d{7,8}$/), modal: true, after: true },
  { target: '.modal .mb', text: 'השם, הדרגה והמחלקה מולאו לפי Vatican. אפשר להשלים טלפון.', modal: true, after: true },
  { target: 'dialog-submit', text: 'לחץ "יצירה".', click: true, modal: true, after: true },
  { target: '.toolbar .search', text: 'המשתמש נוצר ומופיע בחיפוש. (בהדרכה שום דבר לא נשמר.)', after: true },
];

function domainSteps(me) {
  const commander = me.is_super_admin || (me.permissions ?? []).some((permission) => /^admin_\d+$/.test(permission));
  const steps = [
    { route: '/manage/domains', target: '.dcard', text: 'לכל תחום שירות כרטיס: מי מאשר בכל שלב, וכמה קריאות פתוחות. ההגדרות כאן אמיתיות, אבל שום שינוי לא יישמר.' },
    { target: '.dcard .st-lines', text: 'זה מסלול האישור של התחום: השלבים ומי משובץ בכל אחד.' },
    { target: '.dcard .dcard-go', text: 'לחץ על הכרטיס כדי לפתוח את הגדרות התחום.', click: true },
    { keepRoute: true, target: '[role="tablist"]', text: 'ההגדרות מחולקות ללשוניות: מבנה הטופס, יעד טיפול, הגדרות תפעול ועוד.', after: true },
    { target: 'tab-form', text: 'לחץ "מבנה הטופס".', click: true, after: true },
    { target: '.st-tabs-card', text: 'אלה שדות הטופס שהמבקש ממלא. אפשר לשנות שם שדה, חובה ואפשרויות בחירה.', after: true },
  ];
  if (commander) {
    steps.push(
      { target: 'tab-target', text: 'לחץ "יעד טיפול".', click: true, after: true },
      { target: 'target-edit', text: 'יעד הטיפול: תוך כמה זמן קריאה צריכה להיסגר. לחץ כדי לערוך.', click: true, after: true },
      { target: 'dialog-submit', text: 'משנים את היעד ולוחצים "שמירה".', click: true, modal: true, after: true },
      { target: '.st-tabs-card', text: 'בהדרכה השינוי לא נשמר, ולכן מוצג שוב הערך האמיתי.', after: true },
    );
  }
  return steps;
}

const REPORT_STEPS = [
  { route: '/reports', target: '.toolbar', text: 'בוחרים תחום, סטטוס וטווח תאריכים. הנתונים כאן לדוגמה.' },
  { target: '.audit-scroll', text: 'אלה הקריאות שמתאימות לסינון.' },
  { target: 'report-export', text: 'לחץ "ייצוא לאקסל". בהדרכה לא יורד קובץ.', click: true },
  { target: '.audit-scroll tbody tr', text: 'לחיצה על שורה פותחת את הקריאה. לחץ על השורה.', click: true },
  { route: `/reports?booking=${tutorialUuid(1)}`, target: 'route', text: 'כאן רואים את כל פרטי הקריאה, בלי לעזוב את הדו"ח.' },
];

const AUDIT_STEPS = [
  { route: '/audit', target: '.toolbar', text: 'כל שינוי באתר נרשם כאן: מי, מה ומתי. מסננים לפי סוג פעולה, תחום ותוצאה. הרשומות כאן לדוגמה.' },
  { target: '.audit-scroll tbody tr', text: 'לחץ על שורה כדי לראות מה השתנה.', click: true },
  { target: '.audit-open', text: 'לפני ואחרי: מה היה ומה נהיה.', after: true },
  { target: 'audit-verify', text: '"אימות ההיסטוריה" בודק שאף רשומה לא שונתה בדיעבד. לחץ.', click: true },
  { target: '.toolbar .chip', text: 'ההיסטוריה תקינה.', after: true },
];

const SYNC_STEPS = [
  { route: '/sync', target: '.sync-strip', text: 'מצב השליחה לאפליקציה במבט אחד: האם הכול נשלח, ומה ממתין. הנתונים כאן לדוגמה.' },
  { target: 'sync-run', text: '"שליחה עכשיו" שולחת מיד את מה שממתין. לחץ (בהדרכה לא נשלח דבר).', click: true },
  { target: '.sync-strip', text: 'השליחה הופעלה. קבצים שנכשלו או התנגשויות יופיעו ב"דורש טיפול".' },
];

const HATCH_STEPS = [
  { route: '/manage/hatch', target: '.hatch-cols', text: 'צוהר דיגיטלי: שליחה ידנית של קבצים לאפליקציה (ימין) וקבלה ממנה (שמאל). בהדרכה לא נשלח ולא מתקבל דבר.' },
  { target: '.card:has([data-tour="hatch-run"])', text: 'כל כרטיס הוא קובץ אחד. בוחרים מסלול (FTP או bucket) וסינון אם צריך.' },
  { target: 'hatch-run', text: 'לחץ כדי לשלוח את הקובץ.', click: true },
  { target: '.card:has([data-tour="hatch-run"])', text: 'התוצאה מופיעה בכרטיס: כמה רשומות נשלחו ובאיזה קובץ.' },
];

const ORG_STEPS = [
  { route: '/manage/org', target: '.card:has([data-tour="org-new-unit"])', text: 'היחידות והמחלקות של המערכת. לכל יחידה: עריכה, סוגי קריאות ומחיקה לארכיון. שום שינוי לא יישמר.' },
  { target: 'org-new-unit', text: 'לחץ "+" כדי לראות איך מוסיפים יחידה.', click: true },
  { target: '.modal .mb', text: 'בוחרים יחידה מרשימת Vatican ונותנים לה אות. כאן נסגור בלי לשמור.', modal: true, after: true },
  { target: 'dialog-cancel', text: 'לחץ "ביטול".', click: true, modal: true, after: true },
];

const RANK_STEPS = [
  { route: '/manage/ranks', target: '.rank-card', text: 'הדרגות מגיעות מ-Vatican כל לילה. לכל דרגה: כמה משתמשים, מזהה SAP ומזהה באפליקציה. המסך לצפייה בלבד.' },
  { target: '.rank-bar', text: 'מסננים לפי דרגות פעילות או שכבר לא מופיעות ב-Vatican.' },
];

const VATICAN_STEPS = [
  { route: '/manage/vatican-sync', target: '.vsync-control-room', text: 'משיכה ידנית מ-Vatican של היחידות, הדרגות והמשתמשים, במקום לחכות ללילה. בהדרכה שום דבר לא נמשך.' },
  { target: 'vsync-run-units', text: 'לחץ "סנכרן" כדי למשוך את היחידות.', click: true },
  { target: 'vsync-units', text: 'הסנכרון הסתיים ומוצג כמה עודכנו.' },
  { target: 'vsync-users', text: 'זהירות: משיכת משתמשים מוחקת לצמיתות את מי ש-Vatican כבר לא מכיר ביחידה. לכן קודם מוצג מה יקרה.' },
  { target: 'vsync-run-users', text: 'לחץ "סנכרן" כדי לראות את התצוגה המקדימה.', click: true },
  { target: '.modal .mb', text: 'כאן רואים כמה ייווספו, יעודכנו וכמה יימחקו. במציאות אישור כאן מוחק אנשים מהמערכת.', modal: true, after: true },
  { target: 'confirm-cancel', text: 'לחץ "ביטול".', click: true, modal: true, after: true },
];

// data: the dummy world the tutorial runs in (fixtures.js); null = no data needed (the menu tour)
// group: the picker's heading ('daily' / 'manage')
export const TUTORIALS = [
  { id: 'welcome', group: 'daily', title: 'ברוך הבא', blurb: 'סיור קצר בתפריט', icon: 'home', data: null, allowed: () => true, steps: welcomeSteps },
  { id: 'open-request', group: 'daily', title: 'פתיחת קריאה', blurb: 'סוג, פרטים, קבצים ושליחה', icon: 'plus', data: 'request', allowed: canRequest, steps: () => REQUEST_STEPS },
  { id: 'handle-request', group: 'daily', title: 'טיפול בקריאה', blurb: 'סינון, אישור, דחייה ופעולה על כמה יחד', icon: 'check', data: 'approve', allowed: (me) => !me.requesterOnly && canAct(me), steps: () => HANDLE_STEPS },
  { id: 'close-request', group: 'daily', title: 'סגירת קריאה', blurb: 'המתנה, סיום וביטול', icon: 'x', data: 'close', allowed: (me) => !me.requesterOnly && canClose(me), steps: () => CLOSE_STEPS },
  { id: 'reports', group: 'daily', title: 'דו"חות', blurb: 'סינון, תוצאות וייצוא', icon: 'list', data: 'approve', allowed: (me) => navHas(me, 'reports'), steps: () => REPORT_STEPS },
  { id: 'users', group: 'manage', title: 'משתמשים והרשאות', blurb: 'פרטים, מחלקה, תפקידים ומשתמש חדש', icon: 'users', data: 'admin', allowed: (me) => navHas(me, 'users'), steps: () => USERS_STEPS },
  { id: 'domains', group: 'manage', title: 'תחומי שירות', blurb: 'מסלול אישור, טופס ויעד טיפול', icon: 'layers', data: 'admin', allowed: (me) => navHas(me, 'domains'), steps: domainSteps },
  { id: 'org', group: 'manage', title: 'יחידות ומחלקות', blurb: 'הוספה ועריכה של יחידות', icon: 'building', data: 'admin', allowed: (me) => Boolean(me.is_super_admin) && navHas(me, 'org'), steps: () => ORG_STEPS },
  { id: 'ranks', group: 'manage', title: 'דרגות', blurb: 'הדרגות מ-Vatican', icon: 'shield', data: 'admin', allowed: (me) => Boolean(me.is_super_admin) && navHas(me, 'ranks'), steps: () => RANK_STEPS },
  { id: 'audit', group: 'manage', title: 'היסטוריית שינויים', blurb: 'מי שינה מה ואימות', icon: 'eye', data: 'approve', allowed: (me) => Boolean(me.is_super_admin) && navHas(me, 'audit'), steps: () => AUDIT_STEPS },
  { id: 'sync', group: 'manage', title: 'סנכרון עם האפליקציה', blurb: 'מצב השליחה ושליחה עכשיו', icon: 'sync', data: 'approve', allowed: (me) => Boolean(me.is_super_admin) && navHas(me, 'sync'), steps: () => SYNC_STEPS },
  { id: 'hatch', group: 'manage', title: 'צוהר דיגיטלי', blurb: 'שליחה וקבלה ידנית של קבצים', icon: 'download', data: 'admin', allowed: (me) => Boolean(me.is_super_admin) && navHas(me, 'hatch'), steps: () => HATCH_STEPS },
  { id: 'vatican', group: 'manage', title: 'משיכה מ-Vatican', blurb: 'יחידות, דרגות ומשתמשים', icon: 'sync', data: 'admin', allowed: (me) => Boolean(me.is_super_admin) && navHas(me, 'vatican-sync'), steps: () => VATICAN_STEPS },
];

export const GROUPS = [
  { id: 'daily', label: 'פעולות יומיות' },
  { id: 'manage', label: 'ניהול' },
];

export function tutorialsFor(me) {
  return TUTORIALS.filter((tutorial) => tutorial.allowed(me));
}

/** Where a step leads: 'next' / 'back' moves, a click only counts on a click step's own target. */
export function advance(steps, index, event) {
  const step = steps[index];
  if (event.type === 'back') return backFrom(steps, index);
  if (event.type === 'next' && step.click) return index;
  if (event.type === 'click' && (!step.click || event.target !== step.target)) return index;
  return index + 1 >= steps.length ? 'done' : index + 1;
}
