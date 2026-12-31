// The "workflows" part of the API's catalog, as it is answered for these domains. For tests only.
const CAMP = ['admin', 'approver', 'vice_approver'];
const move = (status_id, label, to, roles = CAMP) => ({ status_id, label, to, roles });
const wait = (status_id, to, roles) => move(status_id, `העבר לממתין ל${{ 8: 'קבצים מהלקוח', 9: 'אישור ספק', 10: 'מספר ספק', 19: 'גורם חיצוני' }[status_id]}`, to, roles);
const station = (id, status_ids, moves = [], wait_status_ids = [], old_status_ids = []) => ({ id, status_ids, old_status_ids, wait_status_ids, moves });

const DECIDE = [move(3, 'אישור סופי', 'realization'), move(4, 'דחייה סופית', 'closed')];
const REALIZE = station('realization', [3], [move(5, 'סיום קריאה', 'closed'), move(7, 'ביטול קריאה', 'closed')]);
const END = station('closed', [5, 4, 6, 7]);

const plain = (waits = [], cancel = 'free') => ({
  requester_cancel: cancel,
  stations: [station('approver', cancel === 'approval' ? [1, 20] : [1], [...DECIDE, ...waits.map((id) => wait(id, 'approver', CAMP))], waits, [15, 16]), REALIZE, END],
});

const withOfficer = (officer, waits, cancel) => ({
  requester_cancel: cancel,
  stations: [
    station(
      'control_officer',
      [1],
      [
        move(17, 'אישור והעברה להחלטה סופית', 'approver', ['admin', officer]),
        move(18, 'דחייה והעברה להחלטה סופית', 'approver', ['admin', officer]),
        ...waits.map((id) => wait(id, 'control_officer', [...CAMP, officer])),
        ...DECIDE,
      ],
      waits,
    ),
    station('approver', cancel === 'approval' ? [17, 18, 20] : [17, 18], [...DECIDE, ...waits.map((id) => wait(id, 'approver', CAMP))], waits, [15, 16]),
    REALIZE,
    END,
  ],
});

const INFOSEC = ['infosec_officer', 'admin_infosec'];
const DESK = ['vice_approver', 'admin_ict'];

export const WORKFLOWS = {
  1: plain(),
  5: {
    requester_cancel: 'free',
    stations: [station('barber', [1], [move(11, 'אישור התור', 'closed', ['admin', 'approver', 'barber']), move(12, 'דחיית התור', 'closed', ['barber'])]), station('closed', [6, 7, 11, 12, 13])],
  },
  8: withOfficer('transportation_control_officer', [8, 9, 10, 19], 'free'),
  10: withOfficer('out_unit_food_control_officer', [19], 'approval'),
  11: plain([19], 'approval'),
  13: plain([19]),
  14: {
    requester_cancel: null,
    stations: [
      station('interview_assignment', [101], [move(102, 'נקבע מול המועמד', 'interview_scheduled', [...INFOSEC, 'interview_coordinator']), move(4, 'דחייה', 'closed', INFOSEC)]),
      station('interview_scheduled', [102]),
      station('interviewed', [103]),
      station('awaiting_clearance', [104]),
      station('closed', [4, 105]),
    ],
  },
  15: {
    requester_cancel: 'free',
    stations: [
      station('approver', [1], [move(3, 'אישור סופי', 'realization', INFOSEC), move(4, 'דחייה סופית', 'closed', INFOSEC)], [], [15, 16]),
      station('realization', [3], [move(5, 'סיום קריאה', 'closed', INFOSEC), move(7, 'ביטול קריאה', 'closed', INFOSEC)]),
      END,
    ],
  },
  20: {
    requester_cancel: 'free',
    stations: [
      station('service_desk_queue', [1], [move(151, 'לטיפול המוקד', 'service_desk_handling', DESK), move(5, 'סיום טיפול', 'closed', DESK)]),
      station('service_desk_handling', [151], [move(5, 'סיום טיפול', 'closed', DESK), move(1, 'החזרה לתור', 'service_desk_queue', DESK)]),
      station('closed', [5, 6, 7], [move(151, 'פתיחה מחדש', 'service_desk_handling', ['admin_ict'])]),
    ],
  },
};
WORKFLOWS[16] = WORKFLOWS[15];

const CAMP_STATUSES = [1, 3, 4, 5, 6, 7, 15, 16];

export const WORKFLOW_CATALOG = {
  workflows: WORKFLOWS,
  booking_type_statuses: {
    1: CAMP_STATUSES,
    5: [1, 6, 7, 11, 12, 13],
    8: [...CAMP_STATUSES, 8, 9, 10, 17, 18, 19],
    10: [...CAMP_STATUSES, 17, 18, 19, 20],
    11: [...CAMP_STATUSES, 19, 20],
    13: [...CAMP_STATUSES, 19],
    14: [4, 101, 102, 103, 104, 105],
    15: CAMP_STATUSES,
    16: CAMP_STATUSES,
    20: [1, 5, 6, 7, 151],
  },
  statuses: [
    { id: 1, display_name: 'ההזמנה נשלחה' },
    { id: 3, display_name: 'ההזמנה אושרה וניתנת למימוש' },
    { id: 4, display_name: 'נדחה ע"י גורם טכני' },
    { id: 5, display_name: 'סיום טיפול' },
    { id: 6, display_name: 'בוטל ע"י משתמש' },
    { id: 7, display_name: 'בוטל ע"י גורם טכני' },
    { id: 8, display_name: 'ממתין לקבצים' },
    { id: 9, display_name: 'בתהליך אישור מול חברת ספק' },
    { id: 10, display_name: 'ממתין למספר ספק' },
    { id: 15, display_name: 'הועברה לאישור סופי' },
    { id: 16, display_name: 'הועברה לביטול סופי' },
    { id: 17, display_name: 'אושרה ע"י רמ"ד תו"ב' },
    { id: 18, display_name: 'נדחתה ע"י רמ"ד תו"ב' },
    { id: 19, display_name: 'ממתין לגורם חיצוני' },
    { id: 20, display_name: 'ממתין לאישור ביטול' },
  ],
};
