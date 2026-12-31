import { describe, expect, it } from 'vitest';
import {
  closedWithout, dialogHint, emptyMustLabels, isClosing, lacksSupplierDetails, mustLabels, requesterWaitsForDetails, shownDetail, showsSupplierDetails, supplierFields,
} from './supplier-details';

const detail = (name, label, extra = {}) => ({ name, label, kind: 'text', max_length: 50, is_required: false, value: null, ...extra });
const transport = (reference = {}, room = {}, extra = {}) => ({
  can_edit: true,
  fields: [detail('reference_number', 'מספר אסמכתא', reference), detail('operations_room_number', 'מספר חמ"ל', room)],
  ...extra,
});
const booking = (status_id, supplier_details) => ({ status_id, supplier_details });

describe('which details a booking shows', () => {
  it('shows the card from the final approval on, also when nothing was filled yet', () => {
    expect(showsSupplierDetails(booking(3, transport()))).toBe(true);
    expect(showsSupplierDetails(booking(5, transport()))).toBe(true);
    expect([1, 17, 19, 10, 4, 6, 7, 20].some((status) => showsSupplierDetails(booking(status, transport())))).toBe(false);
  });

  it('keeps showing what was filled when the booking moved on (a request to cancel, a cancellation)', () => {
    expect(showsSupplierDetails(booking(20, transport({ value: '4711' })))).toBe(true);
    expect(showsSupplierDetails(booking(7, transport({ value: '4711' })))).toBe(true);
  });

  it('shows nothing on the other domains, and nothing with a server that does not know them yet', () => {
    expect(showsSupplierDetails(booking(3, null))).toBe(false);
    expect(showsSupplierDetails(booking(3, undefined))).toBe(false);
    expect(supplierFields(null)).toEqual([]);
  });

  it('says what a closed booking was closed without', () => {
    const musts = transport({ is_required: true }, { value: '1' });
    expect(closedWithout(booking(5, musts))).toEqual(['מספר אסמכתא']);
    expect(closedWithout(booking(3, musts))).toEqual([]);
    expect(closedWithout(booking(5, transport({ is_required: true, value: '4711' })))).toEqual([]);
    expect(closedWithout(booking(5, null))).toEqual([]);
  });

  it('tells the requester that the details will come, only while the booking is approved', () => {
    expect(requesterWaitsForDetails([], 3)).toBe(true);
    expect(requesterWaitsForDetails([], 5)).toBe(false);
    expect(requesterWaitsForDetails([], 20)).toBe(false);
    expect(requesterWaitsForDetails([{ name: 'reference_number' }], 3)).toBe(false);
    expect(requesterWaitsForDetails(null, 3)).toBe(false);
  });
});

describe('the fields to fill', () => {
  it('are of the kind and the length the server sends, with a star where the camp commander asked', () => {
    const phone = supplierFields({ can_edit: true, fields: [detail('supplier_phone', 'טלפון הספק', { kind: 'tel', max_length: 20, is_required: true, value: '0501234567' })] })[0];
    expect(phone).toMatchObject({ key: 'supplier_phone', label: 'טלפון הספק', typeName: 'tel', value: '0501234567', editable: true, required: true });
    expect(phone.rules).toMatchObject({ required: 'יש למלא טלפון הספק לפני סיום הקריאה', max: 20 });
  });

  it('are read only for whoever may not fill them, and open in the dialog of a move', () => {
    const readOnly = transport({ is_required: true }, {}, { can_edit: false });
    expect(supplierFields(readOnly).map((field) => field.editable)).toEqual([false, false]);
    expect(supplierFields(readOnly, { editable: true }).map((field) => field.editable)).toEqual([true, true]);
  });

  it('are never a must in the approval', () => {
    expect(supplierFields(transport({ is_required: true }), { editable: true, musts: false }).map((field) => field.required)).toEqual([false, false]);
    expect(supplierFields(transport({ is_required: true }), { editable: true, musts: true }).map((field) => field.required)).toEqual([true, false]);
  });

  it('knows the musts, and which of them are empty', () => {
    const details = transport({ is_required: true }, { is_required: true, value: '100' });
    expect(mustLabels(details)).toEqual(['מספר אסמכתא', 'מספר חמ"ל']);
    expect(emptyMustLabels(details)).toEqual(['מספר אסמכתא']);
    expect(emptyMustLabels(undefined)).toEqual([]);
  });
});

describe('the moves', () => {
  it('only the closing (5) waits for them', () => {
    expect([isClosing({ status_id: 5 }), isClosing({ status_id: 3 }), isClosing(undefined)]).toEqual([true, false, false]);
    expect([lacksSupplierDetails({ missing_supplier_details: ['מספר אסמכתא'] }), lacksSupplierDetails({ missing_supplier_details: [] }), lacksSupplierDetails({})]).toEqual([true, false, false]);
  });

  it('the dialog says when they must be filled', () => {
    const musts = transport({ is_required: true });
    expect(dialogHint(transport(), { status_id: 3 })).toBe('אפשר למלא עכשיו או אחרי האישור. המבקש רואה את הפרטים באתר.');
    expect(dialogHint(musts, { status_id: 3 })).toContain('לפני הסיום חובה למלא: מספר אסמכתא.');
    expect(dialogHint(musts, { status_id: 5 })).toMatch(/^מה שמסומן ב-\* חובה לפני הסיום\./);
    expect(dialogHint(transport(), { status_id: 5 })).toMatch(/^לא חובה\./);
  });
});

describe('how a detail is shown', () => {
  it('a phone number has a dash, also when it is the number of the operations room; the other numbers stay as typed', () => {
    expect(shownDetail({ label: 'טלפון הספק', value: '0501234567' })).toBe('050-1234567');
    expect(shownDetail({ label: 'מספר חמ"ל', value: '031234567' })).toBe('03-1234567');
    expect(shownDetail({ label: 'מספר חמ"ל', value: 'פנימי 1234' })).toBe('פנימי 1234');
    expect(shownDetail({ label: 'מספר אסמכתא', value: '0501234567' })).toBe('0501234567');
  });
});
