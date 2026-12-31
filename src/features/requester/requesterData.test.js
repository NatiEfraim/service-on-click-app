import { describe, expect, it, vi } from 'vitest';
import { OPEN_STATUS_IDS, requesterApi } from '@/lib/api/endpoints';
import { autofillValue, counterOf, fetchCounters, fetchForm, fetchMyRequests, fetchRequestDetails, leafChoices, requestCategories, requestDecisionText, requestRoute, shownFields, stageOf, submitRequest, accessibleBookingTypeIds, cleanInput, inputRuleOf, todayIso } from './requesterData';

const CONSTRUCTION = 13;
const TRANSPORT = 8;
const BARBER = 5;
const CLEARANCE_GRANT = 14;
const SOFTWARE_INSTALL = 20;

describe('fetchMyRequests', () => {
  it('filters open requests on the server and reads past the history page limit', async () => {
    const firstPage = Array.from({ length: 20 }, (_, index) => ({ uuid: String(index), status: { id: 2 } }));
    const lastPage = [{ uuid: 'older', status: { id: 8 } }];
    const myBookings = vi.spyOn(requesterApi, 'myBookings').mockImplementation(async (page) => ({
      data: page <= 10 ? firstPage : lastPage,
    }));
    try {
      const signal = new AbortController().signal;
      const requests = await fetchMyRequests(signal, { openOnly: true });
      expect(myBookings).toHaveBeenCalledWith(11, OPEN_STATUS_IDS, signal);
      expect(requests.at(-1)).toMatchObject({ id: 'older', statusId: 8 });
    } finally {
      myBookings.mockRestore();
    }
  });
});

describe('the hidden barber type in my requests', () => {
  const request = (uuid, type, status) => ({ uuid, booking_type: { id: type }, status: { id: status } });

  it('lists the other requests, and reads on after a page that was full before the barber left it', async () => {
    const full = Array.from({ length: 20 }, (_, index) => request(String(index), index < 19 ? BARBER : TRANSPORT, 1));
    const myBookings = vi.spyOn(requesterApi, 'myBookings').mockImplementation(async (page) => ({ data: page === 1 ? full : [request('last', TRANSPORT, 5)] }));
    try {
      expect((await fetchMyRequests()).map((row) => row.id)).toEqual(['19', 'last']);
    } finally {
      myBookings.mockRestore();
    }
  });

  it('takes the barber requests off the counters, and asks nothing more of a person who has no request', async () => {
    const counters = vi.spyOn(requesterApi, 'counters').mockResolvedValue({ open: 7, action: 2, handling: 5, done: 4 });
    const barber = [1, 11, 12, 13, 6].map((status, index) => request(String(index), BARBER, status));
    const myBookings = vi.spyOn(requesterApi, 'myBookings').mockResolvedValue({ data: barber });
    try {
      expect(await fetchCounters()).toEqual({ open: 5, action: 2, handling: 3, done: 4 });
      expect(myBookings).toHaveBeenCalledExactlyOnceWith(1, null, undefined, '', [BARBER]);
      counters.mockResolvedValue({ open: 0, action: 0, handling: 0, done: 0 });
      expect(await fetchCounters()).toEqual({ open: 0, action: 0, handling: 0, done: 0 });
      expect(myBookings).toHaveBeenCalledOnce();
    } finally {
      counters.mockRestore();
      myBookings.mockRestore();
    }
  });
});

describe('a multi-select', () => {
  const softwareField = {
    id: 3003,
    field_name: 'software_name',
    field_type: { id: 20, name: 'multi_select' },
    position: 30,
    is_required: true,
    options: [{ id: 30028, name: '7-Zip' }, { id: 30029, name: 'Notepad++' }],
  };

  it('becomes a list of checkboxes, one per final option', async () => {
    const form = vi.spyOn(requesterApi, 'form').mockResolvedValue({ data: [softwareField] });
    try {
      const { fields } = await fetchForm(SOFTWARE_INSTALL);
      expect(fields[0].kind).toBe('multi');
      expect(leafChoices(fields[0].options)).toEqual([{ id: 30028, label: '7-Zip' }, { id: 30029, label: 'Notepad++' }]);
    } finally {
      form.mockRestore();
    }
  });

  it('labels a nested option with its path', () => {
    const options = [
      { id: 1, name: 'קטגוריה', children: [{ id: 2, name: 'אפשרות', children: [] }] },
      { id: 3, name: 'לבד', children: [] },
    ];
    expect(leafChoices(options)).toEqual([{ id: 2, label: 'קטגוריה › אפשרות' }, { id: 3, label: 'לבד' }]);
  });

  it('stays a plain field on a camp form, where a multi_select holds a plain value', async () => {
    const form = vi.spyOn(requesterApi, 'form').mockResolvedValue({
      data: [
        { ...softwareField, id: 7001, field_name: 'dairy', field_display_name: 'חלבי' },
        { id: 7002, field_name: 'start_time', field_type: { id: 20, name: 'multi_select' }, position: 40, options: null },
      ],
    });
    try {
      const { fields } = await fetchForm(CONSTRUCTION);
      expect(fields.map((field) => field.kind)).toEqual(['text', 'text']);
    } finally {
      form.mockRestore();
    }
  });

  it('sends every ticked option as values[id][] and leaves an empty field out', async () => {
    const create = vi.spyOn(requesterApi, 'create').mockResolvedValue({ uuid: 'u' });
    try {
      await submitRequest(SOFTWARE_INSTALL, { 3001: '30001', 3003: ['30028', '30029'], 3035: '' }, []);
      const body = create.mock.calls[0][1];
      expect(body.getAll('values[3003][]')).toEqual(['30028', '30029']);
      expect(body.get('values[3001]')).toBe('30001');
      expect(body.has('values[3035]')).toBe(false);
    } finally {
      create.mockRestore();
    }
  });

  it('omits typed option values for hidden or cleared fields', async () => {
    const create = vi.spyOn(requesterApi, 'create').mockResolvedValue({ uuid: 'u' });
    try {
      await submitRequest(SOFTWARE_INSTALL, { 1: '11', 2: '' }, [], { 1: 'current', 2: 'cleared', 3: 'hidden' });
      const body = create.mock.calls[0][1];
      expect(body.get('option_values[1]')).toBe('current');
      expect(body.has('option_values[2]')).toBe(false);
      expect(body.has('option_values[3]')).toBe(false);
    } finally {
      create.mockRestore();
    }
  });

  it('sends nothing for a field with no option ticked', async () => {
    const create = vi.spyOn(requesterApi, 'create').mockResolvedValue({ uuid: 'u' });
    try {
      await submitRequest(SOFTWARE_INSTALL, { 3003: [] }, []);
      const body = create.mock.calls[0][1];
      expect(body.has('values[3003][]')).toBe(false);
      expect(body.has('values[3003]')).toBe(false);
    } finally {
      create.mockRestore();
    }
  });
});

describe('fetchForm', () => {
  it('reads the attachment flag and keeps only the form fields, in order', async () => {
    const form = vi.spyOn(requesterApi, 'form').mockResolvedValue({
      allows_attachments: false,
      data: [
        { id: 2, field_name: 'b', field_type: { name: 'text' }, position: 2 },
        { id: 9, field_name: 'up', field_type: { name: 'file' }, position: 0 },
        { id: 8, field_name: 'h', field_type: { name: 'text' }, section: 'handler', position: 1 },
        { id: 1, field_name: 'a', field_type: { name: 'text' }, position: 1 },
      ],
    });
    try {
      const { fields, allowsFiles } = await fetchForm(20);
      expect(allowsFiles).toBe(false);
      expect(fields.map((field) => field.id)).toEqual([1, 2]);
    } finally {
      form.mockRestore();
    }
  });

  it('allows attachments when the server does not say otherwise (an older server sends no flag)', async () => {
    const form = vi.spyOn(requesterApi, 'form').mockResolvedValue({ data: [] });
    try {
      const { allowsFiles, attachmentsRequired } = await fetchForm(13);
      expect(allowsFiles).toBe(true);
      expect(attachmentsRequired).toBe(false);
    } finally {
      form.mockRestore();
    }
  });

  it('asks for a file only when the server says the attachment is required', async () => {
    const form = vi.spyOn(requesterApi, 'form').mockResolvedValue({ attachments_required: true, data: [] });
    try {
      expect((await fetchForm(CLEARANCE_GRANT)).attachmentsRequired).toBe(true);
    } finally {
      form.mockRestore();
    }
  });

  it('renders an org-driven field (options_source) as a select although its field_type stays text', async () => {
    const form = vi.spyOn(requesterApi, 'form').mockResolvedValue({
      data: [{
        id: 5, field_name: 'department', field_type: { name: 'text' }, position: 1,
        options_source: 'unit_departments', depends_on: { field: 'unit' },
        options: [{ id: 'נס"א', name: 'נס"א', unit_id: 1, unit_name: 'חט"ל' }],
      }],
    });
    try {
      const { fields } = await fetchForm(24);
      expect(fields[0]).toMatchObject({ kind: 'select', optionsSource: 'unit_departments', dependsOn: { field: 'unit', values: [] } });
      expect(fields[0].options[0]).toMatchObject({ id: 'נס"א', name: 'נס"א', unitName: 'חט"ל' });
    } finally {
      form.mockRestore();
    }
  });
});

describe('requestCategories', () => {
  it('includes request types outside the managed and requester catalogs without duplicating known types', () => {
    const managed = { id: 'd8', name: 'Managed', typeIds: [8] };
    const catalog = { id: 'd13', name: 'Catalog', typeIds: [13] };
    const rows = [
      { bookingTypeId: 5, typeName: 'Own request' },
      { bookingTypeId: 5, typeName: 'Own request' },
      { bookingTypeId: 13, typeName: 'Use catalog metadata' },
    ];

    expect(requestCategories(rows, [catalog], [managed])).toEqual([
      expect.objectContaining({ id: 'd5', name: 'Own request', typeIds: [5] }),
      managed,
      catalog,
    ]);
  });
});

describe('fetchRequestDetails', () => {
  it('writes phone answers with a dash and leaves every other number alone', async () => {
    const booking = vi.spyOn(requesterApi, 'booking').mockResolvedValue({
      booking_values: [
        { field_display_name: 'מספר טלפון', field_type: { name: 'tel' }, value: '0533152523' },
        { field_display_name: 'ת"ז', field_type: { name: 'text' }, value: '034879304' },
        { field_display_name: 'איש קשר', field_type: { name: 'select' }, form_fields: [{ field_display_name: 'טלפון', field_type: { name: 'tel' }, value: '037371111' }] },
      ],
    });
    const details = await fetchRequestDetails({ id: 'u', bookingTypeId: 14, statusId: 1 });
    expect(details.values.map((item) => item.value)).toEqual(['053-3152523', '034879304', null, '03-7371111']);
    booking.mockRestore();
  });

  it('names the requester by personal number too', async () => {
    const booking = vi.spyOn(requesterApi, 'booking').mockResolvedValue({
      uuid: 'u',
      user: { full_name: 'נתנאל אפרים', personal_number: '9810738', personal_id: '315552810', phone: '0532157802' },
      booking_values: [],
    });
    const details = await fetchRequestDetails({ id: 'u', bookingTypeId: 1, statusId: 1 });
    expect(details.requester).toEqual({ name: 'נתנאל אפרים', personalNumber: '9810738', personalId: '315552810', phone: '0532157802' });
    booking.mockRestore();
  });
});

describe('stageOf (the API Workflow::stageOf, for a requester)', () => {
  it('sends a received request of a plain domain to the decision, and of הובלות to the control officer', () => {
    expect(stageOf(1, CONSTRUCTION)).toBe('approver');
    expect(stageOf(1, TRANSPORT)).toBe('control_officer');
  });

  it('decides at one station (מש"ק תחום / מפקד תחום), then realization', () => {
    for (const status of [14, 17, 18, 15, 16]) expect(stageOf(status, TRANSPORT)).toBe('approver');
    for (const status of [2, 15, 16]) expect(stageOf(status, CONSTRUCTION)).toBe('approver');
    expect(stageOf(3, CONSTRUCTION)).toBe('realization');
  });

  it('keeps a supplier hold at the station it was sent out from', () => {
    for (const status of [8, 9, 10]) expect([stageOf(status, TRANSPORT, 1), stageOf(status, TRANSPORT, 17), stageOf(status, TRANSPORT)]).toEqual(['control_officer', 'approver', 'control_officer']);
  });

  it('closes every terminal status', () => {
    for (const status of [4, 5, 6, 7, 12, 13]) expect(stageOf(status, CONSTRUCTION)).toBe('closed');
  });

  it('gives the barber one step: waiting for the barber until approved (the end) or closed', () => {
    expect(stageOf(1, BARBER)).toBe('barber');
    expect(stageOf(11, BARBER)).toBe('closed');
    expect(stageOf(12, BARBER)).toBe('closed');
    expect(stageOf(6, BARBER)).toBe('closed');
  });
});

describe('requestRoute (drawn as the management screens draw it)', () => {
  const labels = (route) => route.stations.map((station) => station.label);

  it('draws a plain domain without the control officer', () => {
    const route = requestRoute(2, CONSTRUCTION);
    expect(labels(route)).toEqual(['התקבלה', 'מש"ק תחום / מפקד תחום', 'מימוש', 'סגירה']);
    expect(route.stations[route.here].id).toBe('approver');
    expect(route.mode).toBe('here');
  });

  it('draws הובלות with the control officer, and a supplier hold under the station that waits', () => {
    expect(labels(requestRoute(1, TRANSPORT))).toEqual(['התקבלה', 'רמ"ד תו"ב', 'מש"ק תחום / מפקד תחום', 'מימוש', 'סגירה']);
    const hold = requestRoute(9, TRANSPORT, 17);
    expect(labels(hold)).toEqual(labels(requestRoute(1, TRANSPORT)));
    expect([hold.stations[hold.here].id, hold.mode, hold.waitsFor]).toEqual(['approver', 'hold', 'אישור ספק']);
  });

  it('draws the barber as received → the barber → closed, finished when approved', () => {
    const waiting = requestRoute(1, BARBER);
    expect(labels(waiting)).toEqual(['התקבלה', 'ספר', 'סגירה']);
    expect(waiting.stations[waiting.here].id).toBe('barber');
    const approved = requestRoute(11, BARBER);
    expect(labels(approved)).toEqual(['התקבלה', 'ספר', 'סגירה']);
    expect(approved.mode).toBe('finished');
  });

  it('ends a completed request finished and a rejected one stopped', () => {
    expect(requestRoute(5, CONSTRUCTION).mode).toBe('finished');
    expect(requestRoute(4, CONSTRUCTION).mode).toBe('stopped');
  });

  it('shows which stations a stopped request never reached', () => {
    const skipped = (...of) => requestRoute(...of).stations.filter((station) => station.skipped).map((station) => station.id);
    expect(skipped(6, TRANSPORT, null, ['control_officer'])).toEqual(['approver', 'realization']);
    expect(skipped(4, TRANSPORT)).toEqual(['realization']);
    expect(skipped(5, TRANSPORT)).toEqual([]);
  });
});

describe('a request that waits for an external party (19)', () => {
  it('is an open request of the person who opened it', () => {
    expect(OPEN_STATUS_IDS).toContain(19);
    expect(counterOf({ statusId: 19 })).toBe('handling');
  });

  it('stays at the station it was sent from, at the first one when that is not known', () => {
    for (const type of [TRANSPORT, 10]) {
      expect([1, 17, 15, null].map((parked) => stageOf(19, type, parked))).toEqual(['control_officer', 'approver', 'approver', 'control_officer']);
    }
    for (const type of [CONSTRUCTION, 3, 4, 11]) expect([1, null].map((parked) => stageOf(19, type, parked))).toEqual(['approver', 'approver']);
  });

  it('says under that station what it waits for', () => {
    for (const [type, parked] of [[TRANSPORT, 17], [CONSTRUCTION, 1]]) {
      const waiting = requestRoute(19, type, parked);
      expect([waiting.stage, waiting.mode, waiting.waitsFor, waiting.stations[waiting.here].id]).toEqual(['approver', 'hold', 'גורם חיצוני', 'approver']);
    }
  });

  it('reads where each request was sent from', async () => {
    const myBookings = vi.spyOn(requesterApi, 'myBookings').mockResolvedValue({ data: [{ uuid: 'a', booking_type: { id: 10 }, status: { id: 19 }, parked_status_id: 17 }, { uuid: 'b', booking_type: { id: 10 }, status: { id: 1 } }] });
    try {
      expect((await fetchMyRequests()).map((row) => row.parkedStatusId)).toEqual([17, null]);
    } finally {
      myBookings.mockRestore();
    }
  });
});

describe('requestDecisionText (who my request waits for)', () => {
  const text = (bookingTypeId, typeName, statusId, parkedStatusId) => requestDecisionText({ bookingTypeId, typeName, statusId, parkedStatusId });

  it('follows a request from my רמ"ד תו"ב to the מפקד תחום, and ends with the answer', () => {
    expect([1, 17, 18, 15, 3, 4, 5].map((status) => text(TRANSPORT, 'הובלות', status))).toEqual([
      'ממתין לאישור / דחייה של רמ"ד תו"ב שלך',
      ...Array(3).fill('ממתין לאישור / דחייה של מפקד תחום הובלות'),
      null, null, null,
    ]);
  });

  it('stays with the station the request was parked at', () => {
    expect([1, 17, null].map((parked) => text(10, 'מזון מחוץ ליחידה', 19, parked))).toEqual(['ממתין לאישור / דחייה של רמ"ד תו"ב שלך', 'ממתין לאישור / דחייה של מפקד תחום מזון', 'ממתין לאישור / דחייה של רמ"ד תו"ב שלך']);
    expect(text(CONSTRUCTION, 'בינוי', 19, 1)).toBe('ממתין לאישור / דחייה של מפקד תחום בינוי');
    expect(text(11, 'מזון בתוך היחידה', 20, 3)).toBe('הביטול ממתין לאישור / דחייה של מפקד תחום מזון');
  });

  it('names the barber and the קצין ביטחון מידע, and nobody while the service desk or an interview goes on', () => {
    expect(text(BARBER, 'מספרה', 1)).toBe('ממתין לאישור / דחייה של הספר');
    expect(text(15, 'מדיה נתיקה', 1)).toBe('ממתין לאישור / דחייה של קצין ביטחון מידע');
    expect(text(24, 'פתיחת משתמש', 152)).toBe('ממתין לאישור / דחייה של קצין ביטחון מידע');
    expect([text(SOFTWARE_INSTALL, 'התקנת תוכנה', 1), text(24, 'פתיחת משתמש', 1), text(CLEARANCE_GRANT, 'סיווג', 101)]).toEqual([null, null, null]);
  });
});

describe('a request to cancel that waits for an answer (20)', () => {
  const FOOD = 11;
  it('is an open request, handled by somebody else, at the approver', () => {
    expect(OPEN_STATUS_IDS).toContain(20);
    expect(counterOf({ statusId: 20 })).toBe('handling');
    expect(stageOf(20, FOOD)).toBe('approver');
  });

  it('is drawn at the station it was at', () => {
    const route = requestRoute(20, FOOD, 3);
    expect([route.stage, route.stations[route.here].id, route.mode, route.waitsFor]).toEqual(['approver', 'realization', 'hold', 'אישור ביטול']);
    expect(requestRoute(20, 10, 1).here).toBe(1);
    expect(requestRoute(20, FOOD).stations[requestRoute(20, FOOD).here].id).toBe('approver');
  });

  it('reads that station from the list and from the request itself', async () => {
    const booking = { uuid: 'a', booking_type: { id: FOOD }, status: { id: 20, display_name: 'ממתין לאישור ביטול' }, parked_status_id: 15 };
    const myBookings = vi.spyOn(requesterApi, 'myBookings').mockResolvedValue({ data: [booking, { ...booking, uuid: 'b', status: { id: 1 }, parked_status_id: null }] });
    const one = vi.spyOn(requesterApi, 'booking').mockResolvedValue(booking);
    try {
      const rows = await fetchMyRequests();
      expect(rows.map((row) => row.parkedStatusId)).toEqual([15, null]);
      expect((await fetchRequestDetails(rows[0])).parkedStatusId).toBe(15);
    } finally {
      myBookings.mockRestore();
      one.mockRestore();
    }
  });
});

describe('the clearance grant (14): a route of its own', () => {
  it('stages its statuses by its steps, closed at the end or the refusal', () => {
    expect(stageOf(101, 14)).toBe('interview_assignment');
    expect(stageOf(102, 14)).toBe('interview_scheduled');
    expect(stageOf(103, 14)).toBe('interviewed');
    expect(stageOf(104, 14)).toBe('awaiting_clearance');
    expect(stageOf(105, 14)).toBe('closed');
    expect(stageOf(4, 14)).toBe('closed');
  });

  it('draws its steps as the route, finished when the clearance was granted', () => {
    const scheduled = requestRoute(102, 14);
    expect(scheduled.stations.map((station) => station.label)).toEqual(['הוגשה', 'הקצאה לתחקיר', 'נקבע מול המועמד', 'תוחקר', 'ממתין לקבלת הכשר', 'קיבל הכשר ביטחוני']);
    expect(scheduled.stations[scheduled.here].id).toBe('interview_scheduled');
    expect(scheduled.mode).toBe('here');
    expect(requestRoute(105, 14).mode).toBe('finished');
    expect(requestRoute(4, 14).mode).toBe('stopped');
  });

  it('counts a granted clearance as done and its open steps as handling', () => {
    expect(counterOf({ statusId: 105 })).toBe('done');
    expect(counterOf({ statusId: 101 })).toBe('handling');
    expect(counterOf({ statusId: 104 })).toBe('handling');
    expect(counterOf({ statusId: 4 })).toBeNull();
  });
});

describe('shownFields (a field that depends on another field\'s choice: the server\'s depends_on)', () => {
  const choice = (id, name) => ({ id, name, code: null, isInput: false, inputType: 'text', ltr: false, children: [] });
  const installType = { id: 1, fieldName: 'install_type', kind: 'select', required: true, dependsOn: null, options: [choice(11, 'מדפסת מחוברת'), choice(12, 'מדפסת חדשה')] };
  const printerIp = { id: 2, fieldName: 'printer_ip', kind: 'text', required: true, dependsOn: { field: 'install_type', values: ['מדפסת מחוברת'] }, options: [] };
  const fields = [installType, printerIp];

  it('hides the printer IP until a connected printer is picked', () => {
    expect(shownFields(fields, {}).map((f) => f.id)).toEqual([1]);
    expect(shownFields(fields, { 1: 12 }).map((f) => f.id)).toEqual([1]);
  });

  it('shows the printer IP, required as the server marks it, for a connected printer', () => {
    const shown = shownFields(fields, { 1: 11 });
    expect(shown.map((f) => f.id)).toEqual([1, 2]);
    expect(shown[1].required).toBe(true);
  });

  it('compares a typed parent by its value, and hides a field whose parent is not on the form', () => {
    const network = { id: 3, fieldName: 'network', kind: 'text', required: true, dependsOn: null, options: [] };
    const extra = { id: 4, fieldName: 'extra', kind: 'text', required: false, dependsOn: { field: 'network', values: ['TNG'] }, options: [] };
    expect(shownFields([network, extra], { 3: 'TNG' }).map((f) => f.id)).toEqual([3, 4]);
    expect(shownFields([network, extra], { 3: 'ARMY' }).map((f) => f.id)).toEqual([3]);
    expect(shownFields([extra], {}).map((f) => f.id)).toEqual([]);
  });

  it('leaves a form without dependent fields as it is', () => {
    const plain = [installType, { ...printerIp, dependsOn: null }];
    expect(shownFields(plain, {})).toBe(plain);
  });
});

describe('the org-driven unit → department cascade (options_source, depends_on without values)', () => {
  const unitChoice = (name) => ({ id: name, name, code: null, unitName: null, isInput: false, inputType: 'text', ltr: false, children: [] });
  const departmentChoice = (name, unitName) => ({ id: name, name, code: null, unitName, isInput: false, inputType: 'text', ltr: false, children: [] });
  const unit = {
    id: 1, fieldName: 'unit', kind: 'select', required: true, optionsSource: 'units', dependsOn: null,
    options: [unitChoice('חט"ל'), unitChoice('מקטנא"ר')],
  };
  const department = {
    id: 2, fieldName: 'department', kind: 'select', required: true, optionsSource: 'unit_departments',
    dependsOn: { field: 'unit', values: [] },
    options: [departmentChoice('נס"א', 'חט"ל'), departmentChoice('גבולות וחשיפה', 'חט"ל'), departmentChoice('תוא"ם', 'מקטנא"ר')],
  };
  const fields = [unit, department];

  it('hides the department until any unit is chosen (depends_on without named values)', () => {
    expect(shownFields(fields, {}).map((f) => f.id)).toEqual([1]);
  });

  it('shows the department once a unit holds anything, narrowed to that unit\'s departments', () => {
    const shown = shownFields(fields, { 1: 'חט"ל' });
    expect(shown.map((f) => f.id)).toEqual([1, 2]);
    expect(shown[1].options.map((option) => option.name)).toEqual(['נס"א', 'גבולות וחשיפה']);
    expect(shownFields(fields, { 1: 'מקטנא"ר' })[1].options.map((option) => option.name)).toEqual(['תוא"ם']);
  });
});

describe('the service desk (20-25): a route of its own for the requester too', () => {
  it('stages its statuses: the queue, a representative\'s hands, closed', () => {
    expect(stageOf(1, 20)).toBe('service_desk_queue');
    expect(stageOf(151, 20)).toBe('service_desk_handling');
    expect(stageOf(5, 20)).toBe('closed');
    expect(stageOf(7, 20)).toBe('closed');
  });

  it('draws the submission, its queue and handling, and its closing, placing the request at its stage', () => {
    const sent = requestRoute(1, 20);
    expect(sent.stations.map((station) => station.id)).toEqual(['received', 'service_desk_queue', 'service_desk_handling', 'closed']);
    expect(sent.stations.map((station) => station.label)).toEqual(['הוגשה', 'הקריאה נשלחה', 'בטיפול המוקד', 'סיום טיפול']);
    expect(sent).toMatchObject({ here: 1, mode: 'here' });
    expect(requestRoute(151, 20)).toMatchObject({ here: 2, mode: 'here' });
    expect(requestRoute(5, 20)).toMatchObject({ here: 3, mode: 'finished' });
    expect(requestRoute(7, 20)).toMatchObject({ here: 3, mode: 'stopped' });
  });

  it('counts a request in the desk\'s hands as handling and a completed one as done', () => {
    expect(counterOf({ statusId: 151 })).toBe('handling');
    expect(counterOf({ statusId: 1 })).toBe('handling');
    expect(counterOf({ statusId: 5 })).toBe('done');
    expect(counterOf({ statusId: 7 })).toBeNull();
  });
});

describe('accessibleBookingTypeIds (every category a user has access to)', () => {
  const ALL = Array.from({ length: 25 }, (_, i) => i + 1);
  const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  const perms = (role, ids) => ids.map((id) => `${role}_${id}`);

  it('super admin: every type', () => {
    expect(accessibleBookingTypeIds({ is_super_admin: true, permissions: [] }, ALL)).toEqual(ALL);
  });

  it('infosec officer: 14, 15, 16 although the server manages only 14 for them', () => {
    const me = { permissions: perms('infosec_officer', [14, 15, 16]), managed_booking_types: [14], dashboard_booking_types: [14] };
    expect(accessibleBookingTypeIds(me, ALL)).toEqual([14, 15, 16]);
  });

  it('infosec officer who also holds the camp roles: the service domains too', () => {
    const me = { permissions: [...perms('infosec_officer', [14, 15, 16]), ...perms('approver', range(1, 13))], managed_booking_types: [14] };
    expect(accessibleBookingTypeIds(me, ALL)).toEqual(range(1, 16));
  });

  it('the service desk: its representative and its commander see the six תקשוב types', () => {
    expect(accessibleBookingTypeIds({ permissions: perms('vice_approver', range(20, 25)), managed_booking_types: range(20, 25) }, ALL)).toEqual(range(20, 25));
    expect(accessibleBookingTypeIds({ permissions: perms('admin_ict', range(20, 25)), managed_booking_types: range(20, 25), dashboard_booking_types: range(20, 25) }, ALL)).toEqual(range(20, 25));
  });

  it('department security officer and interview coordinator: the clearance grant', () => {
    expect(accessibleBookingTypeIds({ permissions: ['department_security_officer_14'] }, ALL)).toEqual([14]);
    expect(accessibleBookingTypeIds({ permissions: ['interview_coordinator_14'], managed_booking_types: [14] }, ALL)).toEqual([14]);
  });

  it('plain user: every type they may submit (user_1 .. user_25 but not 14)', () => {
    const ids = ALL.filter((id) => id !== 14);
    expect(accessibleBookingTypeIds({ permissions: perms('user', ids) }, ALL)).toEqual(ids);
  });

  it('camp commander: the domains they administer', () => {
    expect(accessibleBookingTypeIds({ permissions: perms('admin', [1, 2, 5]), managed_booking_types: [1, 2, 5] }, ALL)).toEqual([1, 2, 5]);
  });

  it('a type outside the catalog is never invented', () => {
    expect(accessibleBookingTypeIds({ permissions: ['approver_99'] }, ALL)).toEqual([]);
  });
});
describe('cleanInput (what may be typed in a form field)', () => {
  it('ID number: digits only, at most 9', () => {
    expect(cleanInput(inputRuleOf('personal_id'), '12a3-456 78901')).toBe('123456789');
  });
  it('personal number: digits only, at most 9', () => {
    expect(cleanInput(inputRuleOf('personal_number'), '123456789')).toBe('123456789');
    expect(cleanInput(inputRuleOf('personal_number'), '12a3-456 78901')).toBe('123456789');
  });
  it('phone: digits only, at most 10', () => {
    expect(cleanInput(inputRuleOf('phone'), '054-123 45678')).toBe('0541234567');
    expect(cleanInput(inputRuleOf('commander_phone'), '05412345678')).toBe('0541234567');
  });
  it('names, department, rank, commander: letters only, no digits', () => {
    expect(cleanInput(inputRuleOf('first_name'), 'דניאל1')).toBe('דניאל');
    expect(cleanInput(inputRuleOf('last_name'), "בן-חיים אבו'ת")).toBe("בן-חיים אבו'ת");
    expect(cleanInput(inputRuleOf('rank'), 'רס"ל 7')).toBe('רס"ל ');
    expect(cleanInput(inputRuleOf('commander_name'), 'Dan 2')).toBe('Dan ');
    expect(cleanInput(inputRuleOf('department'), 'לוגיסטיקה 4')).toBe('לוגיסטיקה ');
  });
  it('branch (ענף): takes digits, as the server always did', () => {
    expect(cleanInput(inputRuleOf('branch'), 'ענף 3')).toBe('ענף 3');
    expect(cleanInput(inputRuleOf('branch'), '3')).toBe('3');
    expect(inputRuleOf('branch')).toBeNull();
  });
  it('any other field is left as typed', () => {
    expect(cleanInput(inputRuleOf('notes'), 'abc 123')).toBe('abc 123');
  });
  it('section and role (פתיחת משתמש): letters only', () => {
    expect(cleanInput(inputRuleOf('section'), 'מדור 3')).toBe('מדור ');
    expect(cleanInput(inputRuleOf('role'), 'קצין1')).toBe('קצין');
  });
  it("a permission's receiver: digits only, at most 9 (the server takes 5-9)", () => {
    expect(cleanInput(inputRuleOf('beneficiary'), 'm.a 1234567890')).toBe('123456789');
  });
  it('a device serial: letters, digits and hyphen, at most 100, left to right', () => {
    expect(cleanInput(inputRuleOf('serial'), 'SN-12 34/ab!')).toBe('SN-1234ab');
    expect(cleanInput(inputRuleOf('serial'), 'A'.repeat(120))).toHaveLength(100);
    expect(inputRuleOf('serial').ltr).toBe(true);
  });
  it('a folder name drops what a folder name cannot hold', () => {
    expect(cleanInput(inputRuleOf('folder_name'), 'דוחות: 2026/רבעון "1"?')).toBe('דוחות 2026רבעון 1');
  });
  it('folder owners: personal numbers with commas, spaces and new lines', () => {
    expect(cleanInput(inputRuleOf('owners'), '1234567, 7654321\n99805335;abc')).toBe('1234567, 7654321\n99805335');
  });
  it('size in GB: digits only', () => {
    expect(cleanInput(inputRuleOf('size'), '12.5 GB')).toBe('125');
  });
  it('a computer name or an IP: English letters, digits, hyphen and dot, no spaces', () => {
    expect(cleanInput(inputRuleOf('computer_name'), 'PC-12 אב_3')).toBe('PC-123');
    expect(cleanInput(inputRuleOf('computer_name'), 'AI0099a-12ab')).toBe('AI0099a-12ab');
    expect(cleanInput(inputRuleOf('computer_name'), '10.0.0.1 ')).toBe('10.0.0.1');
  });
  it("a printer's IP: digits and dots, at most 15", () => {
    expect(cleanInput(inputRuleOf('printer_ip'), '10.0.0.1 ip')).toBe('10.0.0.1');
    expect(cleanInput(inputRuleOf('printer_ip'), '255.255.255.2555')).toBe('255.255.255.255');
  });
  it('paths and OUs are written left to right, as typed', () => {
    for (const name of ['path', 'ou_upper', 'ou_lower']) {
      expect(inputRuleOf(name).ltr).toBe(true);
      expect(cleanInput(inputRuleOf(name), '\\\\srv\\share')).toBe('\\\\srv\\share');
    }
  });
  it('dates: an "until" not before today, an incident not after today', () => {
    expect(inputRuleOf('until').notBefore).toBe('today');
    expect(inputRuleOf('incident_date').notAfter).toBe('today');
  });
});

describe('todayIso', () => {
  it('is the local date as YYYY-MM-DD', () => {
    expect(todayIso(new Date(2026, 0, 5, 23, 30))).toBe('2026-01-05');
  });
});

describe('the food control officer switch (11 -> 10)', () => {
  const labelsOf = (route) => route.stations.map((station) => station.label);
  it('gives מזון מחוץ ליחידה (10) the רמ"ד תו"ב station and מזון בתוך היחידה (11) the plain route', () => {
    expect(labelsOf(requestRoute(1, 10))).toEqual(['התקבלה', 'רמ"ד תו"ב', 'מש"ק תחום / מפקד תחום', 'מימוש', 'סגירה']);
    expect(requestRoute(1, 10).here).toBe(1);
    expect(labelsOf(requestRoute(1, 11))).toEqual(['התקבלה', 'מש"ק תחום / מפקד תחום', 'מימוש', 'סגירה']);
    expect(requestRoute(1, 11).here).toBe(1);
    expect(requestRoute(17, 10).here).toBe(2);
  });
});

describe('what the person lookup fills (autofillValue)', () => {
  const text = { options: [] };
  const choice = { options: [{ id: 7, name: 'קבע' }, { id: 8, name: 'חובה' }] };

  it('fills a plain field with the value as it came', () => {
    expect(autofillValue(text, 'סרן')).toBe('סרן');
    expect(autofillValue(text, 315552810)).toBe('315552810');
  });

  it('fills nothing when the registry holds no value', () => {
    expect(autofillValue(text, null)).toBeNull();
    expect(autofillValue(text, undefined)).toBeNull();
    expect(autofillValue(text, '')).toBeNull();
  });

  it('picks the option carrying the name the registry sent', () => {
    expect(autofillValue(choice, 'קבע')).toBe('7');
  });

  it('leaves a choice open when no option carries that name', () => {
    expect(autofillValue(choice, 'אע"צ')).toBeNull();
  });
});
