const BUSY = 'פעולה זו כבר מתבצעת - נסו שוב עוד רגע.';
const QUEUED = 'הפעולה הועברה לתור - התוצאות יהיו זמינות בקרוב.';
const FTP_OFF = 'הממשק ל-FTP כבוי בשרת - ניתן להריץ ישירות מול ה-bucket.';
const SERVER_ERROR = 'הפעולה נכשלה בשרת. נסו שוב או בדקו את יומן השרת.';

const CHANNEL_NAME = {
  export: { ftp: 'ייצוא דרך FTP', bucket: 'ייצוא ישירות ל-bucket' },
  import: { ftp: 'ייבוא דרך FTP', bucket: 'ייבוא ישירות מה-bucket', upload: 'העלאה מהמחשב' },
};
export const channelName = (direction, channel) => CHANNEL_NAME[direction]?.[channel] ?? channel;

const SKIPPED = {
  export_json_disabled: 'הייצוא כבוי בשרת (EXPORT_JSON_ENABLED=false).',
  busy: BUSY,
};

const errorLines = (...lists) => lists.flatMap((list) => list ?? []).map((text) => ({ tone: 'bad', text }));
const channelLine = (data, direction) => (data?.channel ? [{ tone: 'info', text: `מסלול: ${channelName(direction, data.channel)}` }] : []);

// noun: a plural string ('משתמשים'), or { many, one, sentOne } when the count of one needs its own wording
// (e.g. { many: 'יחידות', one: 'יחידה אחת', sentOne: 'נשלחה' }).
const counted = (count, noun) => (typeof noun !== 'string' && count === 1 ? noun.one : `${count} ${typeof noun === 'string' ? noun : noun.many}`);
const sentVerb = (count, noun) => (typeof noun !== 'string' && count === 1 ? noun.sentOne : 'נשלחו');

export function exportLines(data, noun, countKey) {
  const many = typeof noun === 'string' ? noun : noun.many;
  if (!data) return [{ tone: 'bad', text: SERVER_ERROR }];
  if (data.enabled === false) return [{ tone: 'info', text: FTP_OFF }];
  if (data.queued) return [...channelLine(data, 'export'), { tone: 'info', text: QUEUED }];
  const result = data.result ?? {};
  const lines = channelLine(data, 'export');
  if (result.enabled === false) return [...lines, { tone: 'info', text: SKIPPED.export_json_disabled }];
  if (result.busy) return [...lines, { tone: 'info', text: BUSY }];
  if (result.skipped) lines.push({ tone: 'info', text: SKIPPED[result.skipped] ?? `הפעולה דולגה (${result.skipped}).` });

  if (!result.built && (result.status || result.values || result.config)) {
    lines.push({ tone: 'ok', text: 'הייצוא ל-bucket הסתיים: קבצי הסטטוסים, הערכים וההגדרות נכתבו.' });
    return [...lines, ...errorLines(result.errors, result.status?.errors, result.values?.errors, result.config?.errors)];
  }

  const built = result.built;
  const file = result.file ?? built?.file;
  if (built?.written) {
    const sent = built[countKey] ?? 0;
    lines.push({ tone: 'ok', text: `${sentVerb(sent, noun)} ${counted(sent, noun)}${file ? ` בקובץ ${file}` : ''}.` });
    if (built.in_file != null) lines.push({ tone: 'info', text: `בקובץ של היום: ${counted(built.in_file, noun)}.` });
  } else if (built?.reason === 'nothing_waiting') {
    lines.push({ tone: 'info', text: `אין ${many} בהמתנה.` });
  } else if (built?.reason === 'unchanged') {
    lines.push({ tone: 'info', text: 'הקובץ זהה לשליחה האחרונה ולכן לא נשלח שוב. סמנו "שליחה בכפייה" כדי לשלוח בכל זאת.' });
  }
  if (result.destination) lines.push({ tone: 'info', text: `יעד: ${result.destination}` });
  if (result.marked != null) lines.push({ tone: 'info', text: `סומנו כנשלחו: ${result.marked}.` });
  if (result.errors?.length) lines.push({ tone: 'warn', text: 'הסימון לא נוקה - הריצה הבאה תנסה שוב.' });
  return [...lines, ...errorLines(result.errors)];
}

const UNITS = { many: 'יחידות', one: 'יחידה אחת', sentOne: 'נשלחה' };
const DEPARTMENTS = { many: 'מחלקות', one: 'מחלקה אחת' };

// The units-and-departments file: one object per unit with its departments inside
export function orgLines(data) {
  const lines = exportLines(data, UNITS, 'units').map((line) =>
    line.text.startsWith('סומנו כנשלחו:') ? { ...line, text: `סומנו כנשלחו: ${data.result.marked} (יחידות ומחלקות).` } : line);
  const built = data?.result?.built;
  if (built?.written && built.departments != null) lines.push({ tone: 'info', text: `כולל ${counted(built.departments, DEPARTMENTS)}.` });
  return lines;
}

const FORMS = { many: 'טפסים', one: 'טופס אחד', sentOne: 'נשלח' };
const FIELDS = { many: 'שדות', one: 'שדה אחד' };
const OPTIONS = { many: 'אפשרויות', one: 'אפשרות אחת' };
// "ו" joins a word directly and a number with a hyphen
const andThen = (text) => (/^\d/.test(text) ? `ו-${text}` : `ו${text}`);

// The camp forms file (2026-12-20): one object per camp booking type whose options the super admin changed, with all
// its fields and their options (a removed option goes out as removed)
export function formFieldsLines(data) {
  const lines = exportLines(data, FORMS, 'booking_types');
  const built = data?.result?.built;
  if (built?.written && built.form_fields != null) {
    lines.push({ tone: 'info', text: `כולל ${counted(built.form_fields, FIELDS)} ${andThen(counted(built.option_fields ?? 0, OPTIONS))}.` });
  }
  return lines;
}

export function importLines(data) {
  if (!data) return [{ tone: 'bad', text: SERVER_ERROR }];
  const lines = channelLine(data, 'import');
  if (data.ok === false) return [...lines, { tone: 'bad', text: data.error || SERVER_ERROR }, { tone: 'info', text: 'הקבצים שנכשלו נשארו במקומם וינוסו שוב בריצה הבאה.' }];
  if (data.ran === false) return [...lines, { tone: 'info', text: 'לא בוצע - ריצה אחרת פעילה או שהייבוא כבוי.' }];
  return [...lines, { tone: 'ok', text: 'הייבוא הסתיים בהצלחה.' }];
}

export const importSucceeded = (data) => Boolean(data?.ok && data?.ran);

// Files handed over from the browser (POST digital-hatch/upload). The server checks everything again; these checks
// only spare the user a long upload that would be turned away.
const MB = 1024 * 1024;
const UPLOAD_LIMITS = { file: 50 * MB, total: 200 * MB, count: 50 };
const UPLOAD_RULES = {
  bookings: { accept: '.json', prefix: 'SrvOnClick_b2r_export_bookings_', hint: 'קובצי JSON של הזמנות' },
  application_log: { accept: '.json', prefix: 'SrvOnClick_b2r_application_logs_', hint: 'קובצי JSON של לוג פעולות' },
  files: { accept: '.jpg,.jpeg,.png,.pdf,.zip', prefix: 'SrvOnClickFiles_', hint: 'תמונות, PDF או קובץ ZIP' },
};
export const uploadRule = (kind) => UPLOAD_RULES[kind];

export function formatSize(bytes) {
  if (bytes >= MB) return `${(bytes / MB).toFixed(1)}MB`;
  return `${Math.max(1, Math.round(bytes / 1024))}KB`;
}

const extOf = (name) => (name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0] ?? '');

// The reason a single file would be turned away, or null. Wording matches the server's own reasons.
export function uploadProblem(kind, file) {
  const rule = UPLOAD_RULES[kind];
  const ext = extOf(file.name);
  if (!rule.accept.split(',').includes(ext)) return 'סוג קובץ לא נתמך';
  if (file.size > UPLOAD_LIMITS.file) return 'הקובץ גדול מ-50MB';
  if (ext !== '.zip' && !file.name.startsWith(rule.prefix)) return 'שם הקובץ אינו בתבנית של הצוהר';
  return null;
}

// Problems with the whole set (count, total size), or null
export function uploadSetProblem(files) {
  if (files.length > UPLOAD_LIMITS.count) return `ניתן להעלות עד ${UPLOAD_LIMITS.count} קבצים בפעם אחת.`;
  const total = files.reduce((sum, file) => sum + file.size, 0);
  if (total > UPLOAD_LIMITS.total) return `סך הקבצים (${formatSize(total)}) גדול מ-200MB.`;
  return null;
}

const nameList = (rows) => rows.map((row) => (row.reason ? `${row.name}: ${row.reason}` : row.name)).join(' · ');

// Lines for the upload answer: what was imported and what was turned away, grouped by the zip each came out of.
export function uploadLines(data) {
  if (!data) return [{ tone: 'bad', text: SERVER_ERROR }];
  if (data.ok === false) return [{ tone: 'bad', text: data.error || SERVER_ERROR }];
  const accepted = data.accepted ?? [];
  const rejected = data.rejected ?? [];
  const lines = [];
  const groups = new Map();
  for (const row of [...accepted.map((r) => ({ ...r, ok: true })), ...rejected]) {
    const key = row.from_zip ?? '';
    if (!groups.has(key)) groups.set(key, { ok: [], bad: [] });
    groups.get(key)[row.ok ? 'ok' : 'bad'].push(row);
  }
  for (const [zip, group] of groups) {
    const where = zip ? `מתוך ${zip}: ` : '';
    // a zip that was itself accepted is a container, not an imported file
    const imported = group.ok.filter((row) => zip || extOf(row.name) !== '.zip');
    if (imported.length) lines.push({ tone: 'ok', text: `${where}נקלטו ${imported.length} קבצים - ${nameList(imported)}` });
    if (group.bad.length) lines.push({ tone: 'warn', text: `${where}לא נקלטו ${group.bad.length} - ${nameList(group.bad)}` });
  }
  if (data.ran) lines.push({ tone: 'ok', text: 'הייבוא הסתיים בהצלחה.' });
  else lines.push({ tone: 'info', text: 'אף קובץ לא נקלט, ולכן לא בוצע ייבוא.' });
  return lines;
}
