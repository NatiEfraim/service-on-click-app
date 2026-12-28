import { describe, expect, it } from 'vitest';
import { barberStatusTiles } from './barber-dashboard';
import { APPROVAL_STAGES, FOLDED_INTO, pipelineStagesFor } from './constants';
import { isBarberDecision } from '@/lib/booking-actions';
import { OPEN_STATUS_IDS, CLOSED_STATUS_IDS } from '@/lib/api/endpoints';

describe('new barber route', () => {
  it('shows every status an appointment can be in, the empty ones too, and counts no other domain', () => {
    const catalog = { booking_type_statuses: { 5: [1, 6, 11, 12, 13] }, statuses: [{ id: 1, display_name: 'ההזמנה נשלחה' }, { id: 11, display_name: 'אישור על ידי הספר' }] };
    const statistics = { booking_types: [{ booking_type_id: 1, by_status: { 1: 9, 6: 9 } }, { booking_type_id: 5, by_status: { 1: 3, 11: 2 } }] };
    expect(barberStatusTiles(statistics, catalog).map(({ id, label, count }) => [id, label, count])).toEqual([
      [1, 'ההזמנה נשלחה', 3], [6, 'סטטוס 6', 0], [11, 'אישור על ידי הספר', 2], [12, 'סטטוס 12', 0], [13, 'סטטוס 13', 0],
    ]);
    expect(barberStatusTiles(undefined, catalog)).toEqual([]);
    expect(barberStatusTiles({ booking_types: [] }, catalog)).toEqual([]);
  });
  it('counts waiting barber bookings in their own approval stage', () => {
    expect(APPROVAL_STAGES).toContain('barber');
    expect(FOLDED_INTO.barber).toBeUndefined();
    expect(pipelineStagesFor([5], { booking_type_statuses: { 5: [1, 6, 11, 12, 13] } })).toEqual(['barber']);
  });
  it('classifies an approved barber appointment as closed in the requester filter', () => {
    expect(OPEN_STATUS_IDS).not.toContain(11);
    expect(CLOSED_STATUS_IDS).toContain(11);
    expect(OPEN_STATUS_IDS).toContain(3);
  });
  it('counts a request waiting at the ביטחון מידע gate as open', () => {
    expect(OPEN_STATUS_IDS).toContain(152);
    expect(CLOSED_STATUS_IDS).not.toContain(152);
  });
  it('updates only barber decisions in place, preserving other types animation behavior', () => {
    expect(isBarberDecision({ booking_type_id: 5 }, { status_id: 11 })).toBe(true);
    expect(isBarberDecision({ booking_type_id: 5 }, { status_id: 12 })).toBe(true);
    expect(isBarberDecision({ booking_type_id: 5 }, { status_id: 3 })).toBe(false);
    expect(isBarberDecision({ booking_type_id: 8 }, { status_id: 3 })).toBe(false);
  });
});
