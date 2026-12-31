export const STAGE_ORDER = [
  'control_officer',
  'approver',
  'supplier_files',
  'supplier_approval',
  'supplier_number',
  'external_party',
  'barber',
  'realization',
];

export const STAGE_SHORT = {
  topic_handler: 'בטיפול',
  control_officer: 'רמ"ד תו"ב',
  approver: 'מש"ק תחום / מפקד תחום',
  external_party: 'גורם חיצוני',
  supplier_files: 'קבצים מהלקוח',
  supplier_approval: 'אישור ספק',
  supplier_number: 'מספר ספק',
  realization: 'מימוש וסגירה',
  barber: 'ממתין לספר',
  closed: 'סגורה',
  interview_assignment: 'הקצאה לתחקיר',
  interview_scheduled: 'נקבע מול המועמד',
  interviewed: 'תוחקר',
  awaiting_clearance: 'ממתין לקבלת הכשר',
  infosec_approval: 'ממתין לאישור ביטחון מידע',
  service_desk_queue: 'ממתין לנציג מוקד',
  service_desk_handling: 'בטיפול נציג מוקד',
};

export const STAGE_COLOR = {
  topic_handler: '#1F8E8B',
  control_officer: '#8C3F68',
  approver: '#1F8E8B',
  supplier_files: '#AD903F',
  supplier_approval: '#D9962F',
  supplier_number: '#C0782A',
  external_party: '#9A7B4F',
  realization: '#14915F',
  barber: '#39828C',
  closed: '#8A8296',
  interview_assignment: '#8C3F68',
  interview_scheduled: '#39828C',
  interviewed: '#AD903F',
  awaiting_clearance: '#1F8E8B',
  infosec_approval: '#7A4FB0',
  service_desk_queue: '#8C3F68',
  service_desk_handling: '#1F8E8B',
};

export const WAIT_LABEL = {
  approval: 'החלטה פנימית',
  customer_info: 'השלמת מידע מהמבקש',
  supplier: 'ספק חיצוני',
  realization: 'מימוש ההזמנה',
};

export const ROLE_NAME = {
  super_admin: 'מנהל מערכת',
  admin: 'מפקד מחנה',
  approver: 'מפקד תחום',
  vice_approver: 'מש"ק תחום',
  transportation_control_officer: 'רמ"ד תו"ב',
  out_unit_food_control_officer: 'רמ"ד תו"ב',
  control_officer: 'רמ"ד תו"ב',
  barber: 'ספר',
  infosec_officer: 'קצין ביטחון מידע',
  ict_handler: 'מנהל תקשוב',
  admin_ict: 'מפקד תקשוב',
  admin_infosec: 'מפקד ביטחון מידע',
  department_security_officer: 'קב"ט מחלקתי',
  interview_coordinator: 'מתאם תחקיר',
  commander: 'מפקד מחנה / תקשוב / ביטחון מידע',
  user: 'משתמש',
};

const SOURCE_LABEL = {
  external: { label: 'אפליקציה', tone: 'ext' },
  internal: { label: 'פנימית', tone: 'int' },
  web: { label: 'אתר', tone: 'int' },
  system: { label: 'אוטומטי', tone: 'sys' },
  automation: { label: 'אוטומטי', tone: 'sys' },
};

export function sourceTag(source) {
  return source ? SOURCE_LABEL[source] : undefined;
}

const DOMAIN_COLOR = {
  1: '#3D314A',
  2: '#6B4552',
  3: '#2E7470',
  4: '#A07D8C',
  5: '#6E5F7D',
  8: '#145E4A',
  10: '#948E72',
  11: '#5E8C7E',
  13: '#8A8296',
};

export const domainColor = (bookingTypeId) => DOMAIN_COLOR[bookingTypeId] ?? '#8A8296';

const DOMAIN_ICONS = new Set([1, 2, 3, 4, 5, 8, 10, 11, 13]);
const PICTURE = {
  infosec: 'infosec',
  ict: 'it',
  clearance_grant: 'clearance-grant',
  removable_media: 'removable-media',
  security_incident: 'security-incident',
  folder_permission: 'folder-permission',
  manta_permission: 'manta-permission',
  network_folder: 'network-folder',
};
export const requesterIconSrc = (name) => (PICTURE[name] ? `/icons/requester/${PICTURE[name]}.svg` : null);

const REQUEST_TYPE_NAMES = {
  14: 'clearance_grant',
  15: 'removable_media',
  16: 'security_incident',
  26: 'network_folder',
};

export function domainIconSrc(bookingTypeId, name = REQUEST_TYPE_NAMES[bookingTypeId]) {
  return requesterIconSrc(name) ?? (DOMAIN_ICONS.has(bookingTypeId) ? `/icons/domains/${bookingTypeId}.svg` : null);
}

export const DOMAIN_GROUPS = [
  { name: 'רכב', types: [1, 2], iconType: 1, iconSrc: '/icons/groups/car.svg' },
  { name: 'ציוד', types: [3, 4], iconType: 3, iconSrc: '/icons/groups/equipment.svg' },
  { name: 'מזון', types: [10, 11], iconType: 10, iconSrc: '/icons/groups/food.svg' },
];

export function statusTone(statusId) {
  if ([5, 105].includes(statusId)) return 'ok';
  if ([4, 6, 7, 12, 13, 16, 18].includes(statusId)) return 'bad';
  if ([8, 9, 10, 19].includes(statusId)) return 'hold';
  if ([3, 11, 15, 17, 102, 103, 104, 151].includes(statusId)) return 'acc';
  return 'warn';
}

export function actionTone(action) {
  if ([4, 7, 12, 16, 18].includes(action.status_id) || action.direction === 'reject') return 'danger';
  if ([8, 9, 10, 19].includes(action.status_id)) return 'hold';
  if (action.direction === 'back') return 'secondary';
  return 'primary';
}

export function actionVariant(action) {
  return { danger: 'danger', hold: 'hold', secondary: 'default' }[actionTone(action)] ?? 'primary';
}

export const OPTION_FIELD_TYPES = [5, 8, 14, 20];
export const CHOICE_LIST_FIELD_TYPES = [5, 8, 20];
export const FIELD_TYPE_TIME = 4;

export const COMMENT_MAX = 100;
const COMMENT_CHARACTERS = `א-תA-Za-z0-9 !@#$'"_.,:/()+-`;
const COMMENT_PATTERN = new RegExp(`^[${COMMENT_CHARACTERS}]+$`, 'u');
const NOT_IN_COMMENT = new RegExp(`[^${COMMENT_CHARACTERS}]`, 'gu');
export const COMMENT_CHARACTERS_ERROR = `ההערה יכולה להכיל אותיות בעברית ובאנגלית, ספרות, רווח והסימנים ! @ # $ ' " _ . , : / ( ) + - בלבד`;

const LOOK_ALIKES = [
  [/[׳’‘]/g, "'"],
  [/[״“”]/g, '"'],
  [/[־–—]/g, '-'],
  [/\s/g, ' '],
];

export const cleanComment = (value) => LOOK_ALIKES.reduce((text, [signs, plain]) => text.replace(signs, plain), value).replace(NOT_IN_COMMENT, '');

export function commentError(comment, required, max = COMMENT_MAX) {
  const text = comment.trim();
  if (!text) return required ? 'יש לצרף הערה לביצוע פעולה זו' : null;
  if (text.length > max) return `ההערה יכולה להכיל עד ${max} תווים`;
  if (!COMMENT_PATTERN.test(text)) return COMMENT_CHARACTERS_ERROR;
  return null;
}

export const STAGE_FILTER_ORDER = ['barber', ...STAGE_ORDER.filter((stage) => stage !== 'barber')];

export const SHOW_DEPARTMENTS = true;
