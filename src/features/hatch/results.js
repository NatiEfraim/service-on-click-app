const BUSY = 'פעולה זו כבר מתבצעת - נסו שוב עוד רגע.';
const QUEUED = 'הפעולה הועברה לתור - התוצאות יהיו זמינות בקרוב.';
const FTP_OFF = 'הממשק ל-FTP כבוי בשרת - ניתן להריץ ישירות מול ה-bucket.';
const SERVER_ERROR = 'הפעולה נכשלה בשרת. נסו שוב או בדקו את יומן השרת.';

const CHANNEL_NAME = {
  export: { ftp: 'ייצוא דרך FTP', bucket: 'ייצוא ישירות ל-bucket' },
  import: { ftp: 'ייבוא דרך FTP', bucket: 'ייבוא ישירות מה-bucket' },
};
export const channelName = (direction, channel) => CHANNEL_NAME[direction]?.[channel] ?? channel;

const SKIPPED = {
  export_json_disabled: 'הייצוא כבוי בשרת (EXPORT_JSON_ENABLED=false).',
  busy: BUSY,
};

const errorLines = (...lists) => lists.flatMap((list) => list ?? []).map((text) => ({ tone: 'bad', text }));
const channelLine = (data, direction) => (data?.channel ? [{ tone: 'info', text: `מסלול: ${channelName(direction, data.channel)}` }] : []);

export function exportLines(data, noun, countKey) {
  if (!data) return [{ tone: 'bad', text: SERVER_ERROR }];
  if (data.enabled === false) return [{ tone: 'info', text: FTP_OFF }];
  if (data.queued) return [...channelLine(data, 'export'), { tone: 'info', text: QUEUED }];
  const result = data.result ?? {};
  const lines = channelLine(data, 'export');
  if (result.busy) return [...lines, { tone: 'info', text: BUSY }];
  if (result.skipped) lines.push({ tone: 'info', text: SKIPPED[result.skipped] ?? `הפעולה דולגה (${result.skipped}).` });

  if (!result.built && (result.status || result.values || result.config)) {
    lines.push({ tone: 'ok', text: 'הייצוא ל-bucket הסתיים: קבצי הסטטוסים, הערכים וההגדרות נכתבו.' });
    return [...lines, ...errorLines(result.errors, result.status?.errors, result.values?.errors, result.config?.errors)];
  }

  const built = result.built;
  const file = result.file ?? built?.file;
  if (built?.written) {
    lines.push({ tone: 'ok', text: `נשלחו ${built[countKey] ?? 0} ${noun}${file ? ` בקובץ ${file}` : ''}.` });
    if (built.in_file != null) lines.push({ tone: 'info', text: `בקובץ של היום: ${built.in_file} ${noun}.` });
  } else if (built?.reason === 'nothing_waiting') {
    lines.push({ tone: 'info', text: `אין ${noun} בהמתנה.` });
  } else if (built?.reason === 'unchanged') {
    lines.push({ tone: 'info', text: 'הקובץ זהה לשליחה האחרונה ולכן לא נשלח שוב. סמנו "שליחה בכפייה" כדי לשלוח בכל זאת.' });
  }
  if (result.destination) lines.push({ tone: 'info', text: `יעד: ${result.destination}` });
  if (result.marked != null) lines.push({ tone: 'info', text: `סומנו כנשלחו: ${result.marked}.` });
  if (result.errors?.length) lines.push({ tone: 'warn', text: 'הסימון לא נוקה - הריצה הבאה תנסה שוב.' });
  return [...lines, ...errorLines(result.errors)];
}

export function importLines(data) {
  if (!data) return [{ tone: 'bad', text: SERVER_ERROR }];
  const lines = channelLine(data, 'import');
  if (data.ok === false) return [...lines, { tone: 'bad', text: data.error || SERVER_ERROR }, { tone: 'info', text: 'הקבצים שנכשלו נשארו במקומם וינוסו שוב בריצה הבאה.' }];
  if (data.ran === false) return [...lines, { tone: 'info', text: 'לא בוצע - ריצה אחרת פעילה או שהייבוא כבוי.' }];
  return [...lines, { tone: 'ok', text: 'הייבוא הסתיים בהצלחה.' }];
}

export const importSucceeded = (data) => Boolean(data?.ok && data?.ran);
