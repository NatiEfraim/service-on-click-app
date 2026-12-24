import { buildNav, can } from '@/lib/nav';
import { ICT_TYPES, INFOSEC_TYPES, isTopicType } from '@/lib/topicTypes';
import { FIELD, REQUEST_TYPE_ID, tutorialUuid } from './fixtures';
import { backFrom } from './reconcile';

/*
 * Tutorials as data. They run on the real screens; `data` names the dummy world they need (fixtures.js), and while
 * one runs every API request is answered from it (lib/tutorialMode.js). Each step:
 *  route     – the real URL this step needs (inherited by the next steps); the page is brought there on entering it
 *  keepRoute – from this step on the URL is whatever the user's clicks made (e.g. a settings page of a real domain)
 *  target    – a data-tour key on a real element, or a CSS selector (null: no spotlight, bubble centred)
 *  click     – the step waits for a click on the target instead of "הבא"
 *  toggle    – the click opens and closes: entering the step (also by going back) closes what is open first
 *  free      – the control works while the step is on, and "הבא" moves on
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

const typeIdsOf = (me, pattern) => (me.permissions ?? []).map((permission) => pattern.exec(permission)).filter(Boolean).map((match) => Number(match[1]));

export function canRequest(me) {
  return !me.is_handler_only;
}

/**
 * What a user does with a request in handling (the real screens offer these): a regular domain's handler or commander
 * waits, finishes and cancels. The topic routes (service desk, clearance) have their own steps, in the handling tutorial.
 */
export function canClose(me) {
  if (me.is_super_admin || me.is_handler_only) return true;
  return typeIdsOf(me, /^admin_(\d+)$/).some((id) => !isTopicType(id));
}

/**
 * Which handling this user really does, so the tutorial shows only actions the real card offers them:
 * 'approver' (approve / reject a regular domain's request), 'desk' (the ICT service desk: take it, finish it),
 * 'interview' (the clearance interview: schedule, interviewed), 'infosec' (clearance: grant or reject), or null.
 */
export function handlingRole(me) {
  if (me.requesterOnly) return null;
  if (me.is_super_admin) return 'approver';
  const approves = typeIdsOf(me, /^(?:admin|approver|vice_approver|transportation_control_officer|out_unit_food_control_officer|in_unit_food_control_officer)_(\d+)$/);
  if (approves.some((id) => !isTopicType(id))) return 'approver';
  if (typeIdsOf(me, /^(?:ict_handler|admin_ict)_(\d+)$/).length || approves.some((id) => ICT_TYPES.includes(id))) return 'desk';
  if (typeIdsOf(me, /^interview_coordinator_(\d+)$/).length) return 'interview';
  if (typeIdsOf(me, /^(?:infosec_officer|admin_infosec)_(\d+)$/).length || approves.some((id) => INFOSEC_TYPES.includes(id))) return 'infosec';
  return null;
}

// the domains whose dummy card fits each handling role (interviews are the clearance type)
const ROLE_TYPES = { desk: ICT_TYPES, interview: [14], infosec: INFOSEC_TYPES };

/** The real type the dummy bookings borrow: one this user manages that fits their handling role, so the card's name and route match its actions. */
export function tutorialTypeOf(me, types) {
  const fits = ROLE_TYPES[handlingRole(me)];
  const managed = types.filter((type) => (me.managed_booking_types ?? []).includes(type.id));
  const match = (list) => (fits ? list.find((type) => fits.includes(type.id)) : list.find((type) => !isTopicType(type.id)));
  return match(managed) ?? match(types) ?? managed[0] ?? types[0];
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

const LIST_STEPS = [
  { route: LIST, target: '.tickets', text: 'זו רשימת הקריאות. נטפל בקריאות על המסך האמיתי. הקריאות כאן לדוגמה ושום דבר לא נשמר.' },
  { target: '.toolbar .seg', text: 'בוחרים תצוגה. למשל "פתוחות" או "חורגות מיעד".' },
  { target: '#requests-q', text: 'אפשר לחפש לפי מספר קריאה, מספר אישי או שם.' },
  { target: 'filters-toggle', text: 'לחץ על "סינון" כדי לסנן לפי תחום, שלב, סטטוס ותאריך.', click: true, toggle: true },
  { target: '.requests-filters', text: 'בוחרים כאן את הסינון. הרשימה מתעדכנת מיד.', after: true },
  { target: `ticket-open-${SERIAL[0]}`, text: 'לחץ על הקריאה כדי לפתוח את הכרטיס שלה.', click: true },
  { route: CARD, target: 'route', text: 'המסלול מראה מי כבר טיפל, איפה הקריאה עכשיו ומי הבא בתור.' },
];
const press = (status, text) => [
  { target: `drawer-act-${status}`, text, click: true },
  { target: 'dialog-submit', text: 'אפשר להוסיף הערה. לחץ שוב כדי לאשר.', click: true, modal: true, after: true },
];
// the actions each handling role really has (fixtures.js HANDLING gives the dummy card the same ones)
const HANDLING_STEPS = {
  approver: [
    { target: 'drawer-act-18', text: 'ב"דחייה" חובה לכתוב סיבה, והמבקש יראה אותה.' },
    ...press(17, 'הכול תקין? לחץ על "אישור והעברה לגורם המטפל".'),
    { target: 'route', text: 'יש כמה שניות לבטל בהודעה, ואז הקריאה מאושרת ועוברת לגורם המטפל.' },
    { route: LIST, target: `.ticket:has([data-tour="pick-${SERIAL[1]}"]) .cbx`, text: 'כמה קריאות דומות? סמן את הקריאה הזו.', until: picked(SERIAL[1]) },
    { target: `.ticket:has([data-tour="pick-${SERIAL[2]}"]) .cbx`, text: 'ועכשיו גם את זו.', until: picked(SERIAL[2]), after: true },
    { target: '.bulk-bar-row', text: 'הפעולה שתבחר כאן תחול על כל הקריאות שסימנת.', after: true },
  ],
  desk: [
    ...press(151, 'קריאה חדשה במוקד? לחץ "העבר לטיפול המוקד".'),
    { target: 'route', text: 'יש כמה שניות לבטל בהודעה, ואז הקריאה עוברת לטיפול המוקד.' },
    { target: 'drawer-act-5', text: 'בסוף הטיפול: "סיום טיפול". ואם אין מה לעשות, "נסגרה ללא ביצוע" עם סיבה.' },
  ],
  interview: [
    ...press(102, 'קבעת מועד עם המועמד? לחץ "נקבע מול המועמד".'),
    { target: 'route', text: 'יש כמה שניות לבטל בהודעה, ואז המועד נרשם והקריאה עוברת לשלב הבא.' },
    { target: 'drawer-act-103', text: 'אחרי התחקיר מסמנים "תוחקר", והקריאה עוברת לקצין ביטחון מידע.' },
  ],
  infosec: [
    { target: 'drawer-act-4', text: 'ב"דחייה" חובה לכתוב סיבה.' },
    ...press(104, 'התחקיר תקין? לחץ "ממתין לקבלת הכשר".'),
    { target: 'route', text: 'הקריאה עברה לשלב הבא במסלול.' },
  ],
};
const handleSteps = (me) => [...LIST_STEPS, ...(HANDLING_STEPS[handlingRole(me)] ?? [])];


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

const USERS_LIST_STEPS = [
  { route: '/manage/users', target: '.toolbar .search', text: 'מחפשים משתמש לפי שם או מספר אישי. האנשים כאן לדוגמה ושום דבר לא נשמר.' },
  { target: '.toolbar .seg', text: '"בעלי תפקידים" מציג מי שיש לו תפקיד; "כל המשתמשים" את כולם.' },
  { target: 'people-details', text: 'לחץ "פרטים" כדי לפתוח את פרטי המשתמש.', click: true },
];
const PERMISSION_STEPS = [
  { target: 'people-permissions', text: 'לחץ "הרשאות" כדי לשבץ או להסיר תפקיד.', click: true },
  { target: '.modal .mb', text: 'מסמנים או מבטלים תפקיד בכל תחום. רמ"ד תו"ב דורש מחלקה המשותפת לאפליקציה; בלעדיה מופיעה הודעה, ואת המחלקה בוחרים ב"פרטי משתמש".', modal: true, after: true },
  { target: '.modal footer', text: 'שמירה דורשת סיבה. לחץ "שמירה" או "ביטול".', click: true, buttons: true, modal: true, after: true },
];
// the super admin edits a user's details and adds users; for anyone else the details are to look at only
const USERS_EDIT_STEPS = [
  { target: 'department-field', text: 'כאן משנים מחלקה (וטלפון או דרגה, כשהם לא מגיעים מ-Vatican). אפשר לבחור מחלקה אחרת.', free: true, modal: true, after: true },
  { target: 'dialog-submit', text: 'לחץ "שמירה".', click: true, modal: true, after: true },
];
const USERS_VIEW_STEPS = [
  { target: '.modal .mb', text: 'אלה פרטי המשתמש: יחידה, מחלקה, טלפון ודרגה. כאן הם לצפייה בלבד, מעדכן אותם מנהל המערכת.', modal: true, after: true },
  { target: 'dialog-cancel', text: 'לחץ "סגירה".', click: true, modal: true, after: true },
];
const NEW_USER_STEPS = [
  { target: 'new-user', text: 'עכשיו נוסיף משתמש חדש. לחץ "משתמש חדש".', click: true },
  { target: '.modal input[inputmode="numeric"]', text: 'הקלד מספר אישי, למשל 0000099. הפרטים יגיעו מ-Vatican.', until: filled('.modal input[inputmode="numeric"]', /^\d{7,8}$/), modal: true, after: true },
  { target: '.modal .mb', text: 'השם, הדרגה והמחלקה מולאו לפי Vatican. אפשר להשלים טלפון.', modal: true, after: true },
  { target: 'dialog-submit', text: 'לחץ "יצירה".', click: true, modal: true, after: true },
  { target: '.toolbar .search', text: 'המשתמש נוצר ומופיע בחיפוש. (בהדרכה שום דבר לא נשמר.)', after: true },
];
const usersSteps = (me) => [...USERS_LIST_STEPS, ...(me.is_super_admin ? USERS_EDIT_STEPS : USERS_VIEW_STEPS), ...PERMISSION_STEPS, ...(me.is_super_admin ? NEW_USER_STEPS : [])];

/**
 * The domain the tutorial opens, so every step points at a tab the real settings screen shows this user:
 * the handling target tab (a commander of a regular domain; editing it also needs targets.manage), or else the form
 * tab (a topic domain the user owns, or any for the super admin). null: the user has neither, the tour stays on the list.
 */
export function domainFor(me) {
  const unit = me.user?.unit_id ?? null;
  if (unit === null) return null;
  const commanded = me.is_super_admin ? (me.managed_booking_types ?? []).map(Number) : typeIdsOf(me, /^admin_(\d+)$/);
  const regular = commanded.find((id) => !isTopicType(id));
  if (regular !== undefined) return { unit, type: regular, tab: 'target', edit: me.capabilities?.['targets.manage'] === true };
  const owned = me.is_super_admin ? [...ICT_TYPES, ...INFOSEC_TYPES] : (me.route_owner_booking_types ?? []).map(Number);
  const topic = owned.find((id) => isTopicType(id));
  return topic === undefined ? null : { unit, type: topic, tab: 'form', edit: false };
}

function domainSteps(me) {
  const domain = domainFor(me);
  const steps = [
    { route: '/manage/domains', target: '.dcard', text: 'לכל תחום שירות כרטיס: מי מאשר בכל שלב, וכמה קריאות פתוחות. ההגדרות כאן אמיתיות, אבל שום שינוי לא יישמר.' },
    { target: '.dcard .st-lines', text: 'זה מסלול האישור של התחום: השלבים ומי משובץ בכל אחד.' },
  ];
  if (!domain) return [...steps, { target: '.dcard', text: 'לחיצה על כרטיס פותחת את ההגדרות של התחום שבאחריותך.' }];
  const settings = `/manage/settings/${domain.unit}/${domain.type}`;
  steps.push(
    { target: `.dcard-go[href="${settings}"]`, text: 'לחץ על הכרטיס כדי לפתוח את הגדרות התחום.', click: true },
    { route: settings, target: '[role="tablist"]', text: 'ההגדרות מחולקות ללשוניות. רואים רק את מה שפתוח לך בתחום הזה.' },
  );
  if (domain.tab === 'form') {
    steps.push(
      { target: 'tab-form', text: 'לחץ "מבנה הטופס".', click: true },
      { route: `${settings}?tab=form`, target: '.st-tabs-card', text: 'אלה שדות הטופס שהמבקש ממלא. אפשר לשנות שם שדה, חובה ואפשרויות בחירה.', after: true },
    );
    return steps;
  }
  steps.push(
    { target: 'tab-target', text: 'לחץ "יעד טיפול".', click: true },
    { route: `${settings}?tab=target`, target: '.st-tabs-card', text: 'יעד הטיפול: תוך כמה זמן קריאה צריכה להיסגר.', after: true },
  );
  if (domain.edit) {
    steps.push(
      { target: 'target-edit', text: 'לחץ כדי לערוך את היעד.', click: true, after: true },
      { target: 'dialog-submit', text: 'משנים את היעד ולוחצים "שמירה".', click: true, modal: true, after: true },
      { target: '.st-tabs-card', text: 'היעד עודכן ומוצג כאן. (בהדרכה בלבד, שום דבר לא נשמר.)', after: true },
    );
  }
  return steps;
}

const REPORT_STEPS = [
  { route: '/reports', target: '.toolbar', text: 'בוחרים תחום, שלב, סטטוס וטווח תאריכים. הנתונים כאן לדוגמה.' },
  { target: '.audit-scroll', text: 'אלה הקריאות שמתאימות לסינון.' },
  { target: 'report-export', text: 'לחץ "ייצוא לאקסל". אפשר גם לייצא ל-PDF. בהדרכה לא יורד קובץ.', click: true },
  { target: '.audit-scroll tbody tr', text: 'לחיצה על שורה פותחת את הקריאה. לחץ על השורה.', click: true },
  { route: `/reports?booking=${tutorialUuid(1)}`, target: 'route', text: 'כאן רואים את כל פרטי הקריאה, בלי לעזוב את הדו"ח.' },
];

const AUDIT_STEPS = [
  { route: '/audit', target: '.toolbar', text: 'כל שינוי באתר נרשם כאן: מי, מה ומתי. מסננים לפי סוג פעולה, תחום ותוצאה. הרשומות כאן לדוגמה.' },
  { target: '.audit-scroll tbody tr', text: 'לחץ על שורה כדי לראות מה השתנה.', click: true, toggle: true },
  { target: '.audit-open + .expand-row', text: 'לפני ואחרי: מה היה ומה נהיה.', after: true },
  { target: 'audit-verify', text: '"אימות ההיסטוריה" בודק שאף רשומה לא שונתה בדיעבד. לחץ.', click: true },
  { target: '.toolbar .chip', text: 'ההיסטוריה תקינה, וכאן רואים כמה רשומות נבדקו.', after: true },
];

const SYNC_STEPS = [
  { route: '/sync', target: '.sync-strip', text: 'מצב השליחה לאפליקציה במבט אחד: האם הכול נשלח, ומה ממתין. הנתונים כאן לדוגמה.' },
  { target: 'sync-run', text: '"סנכרון עכשיו" שולח מיד את מה שממתין. לחץ (בהדרכה לא נשלח דבר).', click: true },
  { target: '.sync-strip', text: 'השליחה הופעלה. קבצים שנכשלו או התנגשויות יופיעו ב"דורש טיפול".' },
];
const SYNC_VIEW_STEPS = [
  SYNC_STEPS[0],
  { target: '.sync-strip', text: 'קבצים שנכשלו או התנגשויות מופיעים ב"דורש טיפול". את השליחה עצמה מפעיל מנהל המערכת.' },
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
  { target: '.rank-bar', text: '"עם משתמשים" משאיר רק דרגות שיש להן משתמשים; "הכל" מציג את כולן.' },
];

const VATICAN_STEPS = [
  { route: '/manage/vatican-sync', target: '.vsync-control-room', text: 'משיכה ידנית מ-Vatican של היחידות, הדרגות והמשתמשים, במקום לחכות ללילה. בהדרכה שום דבר לא נמשך.' },
  { target: 'vsync-run-units', text: 'לחץ "סנכרן" כדי למשוך את היחידות.', click: true },
  { target: '.vsync-history', text: 'הסנכרון הסתיים. ב"סנכרונים אחרונים" רואים כמה יחידות עודכנו וכמה נשארו בלי שינוי.' },
  { target: 'vsync-users', text: 'זהירות: משיכת משתמשים מוחקת לצמיתות את מי ש-Vatican כבר לא מכיר ביחידה. לכן קודם מוצג מה יקרה.' },
  { target: 'vsync-run-users', text: 'לחץ "סנכרן" כדי לראות את התצוגה המקדימה.', click: true },
  { target: '.modal .mb', text: 'כאן רואים כמה ייווצרו, כמה ייבדקו ויעודכנו וכמה יימחקו. במציאות אישור כאן מוחק אנשים מהמערכת.', modal: true, after: true },
  { target: 'confirm-cancel', text: 'לחץ "ביטול".', click: true, modal: true, after: true },
];

// data: the dummy world the tutorial runs in (fixtures.js); null = no data needed (the menu tour)
// group: the picker's heading ('daily' / 'manage')
export const TUTORIALS = [
  { id: 'welcome', group: 'daily', title: 'ברוך הבא', blurb: 'סיור קצר בתפריט', icon: 'home', data: null, allowed: () => true, steps: welcomeSteps },
  { id: 'open-request', group: 'daily', title: 'פתיחת קריאה', blurb: 'סוג, פרטים, קבצים ושליחה', icon: 'plus', data: 'request', allowed: canRequest, steps: () => REQUEST_STEPS },
  { id: 'handle-request', group: 'daily', title: 'טיפול בקריאה', blurb: 'סינון, פתיחת קריאה והפעולות שלך בה', icon: 'check', data: 'approve', options: (me) => ({ role: handlingRole(me) }), allowed: (me) => handlingRole(me) !== null, steps: handleSteps },
  { id: 'close-request', group: 'daily', title: 'סגירת קריאה', blurb: 'המתנה, סיום וביטול', icon: 'x', data: 'close', allowed: (me) => !me.requesterOnly && canClose(me), steps: () => CLOSE_STEPS },
  { id: 'reports', group: 'daily', title: 'דו"חות', blurb: 'סינון, תוצאות וייצוא', icon: 'list', data: 'approve', allowed: (me) => navHas(me, 'reports'), steps: () => REPORT_STEPS },
  { id: 'users', group: 'manage', title: 'משתמשים והרשאות', blurb: 'חיפוש, פרטים ותפקידים', icon: 'users', data: 'admin', allowed: (me) => navHas(me, 'users'), steps: usersSteps },
  { id: 'domains', group: 'manage', title: 'תחומי שירות', blurb: 'מסלול אישור, טופס ויעד טיפול', icon: 'layers', data: 'admin', allowed: (me) => navHas(me, 'domains'), steps: domainSteps },
  { id: 'org', group: 'manage', title: 'יחידות ומחלקות', blurb: 'הוספה ועריכה של יחידות', icon: 'building', data: 'admin', allowed: (me) => Boolean(me.is_super_admin) && navHas(me, 'org'), steps: () => ORG_STEPS },
  { id: 'ranks', group: 'manage', title: 'דרגות', blurb: 'הדרגות מ-Vatican', icon: 'shield', data: 'admin', allowed: (me) => Boolean(me.is_super_admin) && navHas(me, 'ranks'), steps: () => RANK_STEPS },
  { id: 'audit', group: 'manage', title: 'היסטוריית שינויים', blurb: 'מי שינה מה ואימות', icon: 'eye', data: 'approve', allowed: (me) => Boolean(me.is_super_admin) && navHas(me, 'audit'), steps: () => AUDIT_STEPS },
  { id: 'sync', group: 'manage', title: 'סנכרון עם האפליקציה', blurb: 'מצב השליחה וסנכרון עכשיו', icon: 'sync', data: 'approve', allowed: (me) => Boolean(me.is_super_admin) && navHas(me, 'sync'), options: (me) => ({ canOperateSync: can(me, 'sync.operate') }), steps: (me) => (can(me, 'sync.operate') ? SYNC_STEPS : SYNC_VIEW_STEPS) },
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
