import { describe, expect, it } from 'vitest';
import { http } from './client';
import { authApi, bookingsApi, bookingsReportApi, insightsApi, peopleApi, requesterApi, settingsApi, startupApi } from './endpoints';

async function sentBy(call) {
  let sent = null;
  const adapter = http.defaults.adapter;
  http.defaults.adapter = async (config) => {
    sent = { method: config.method, url: config.url, body: JSON.parse(config.data) };
    return { data: {}, status: 201, statusText: 'Created', headers: {}, config };
  };
  try {
    await call();
  } finally {
    http.defaults.adapter = adapter;
  }
  return sent;
}

async function askedFor(call) {
  let asked = null;
  const adapter = http.defaults.adapter;
  http.defaults.adapter = async (config) => {
    asked = { method: config.method, url: config.url, params: config.params };
    return { data: { data: {} }, status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    await call();
  } finally {
    http.defaults.adapter = adapter;
  }
  return asked;
}

async function answering(answers, call) {
  const asked = [];
  const adapter = http.defaults.adapter;
  http.defaults.adapter = async (config) => {
    asked.push({ url: config.url, params: config.params });
    return { data: answers(config), status: 200, statusText: 'OK', headers: {}, config };
  };
  try {
    return { asked, result: await call().catch((error) => ({ failed: error.status, message: error.message })) };
  } finally {
    http.defaults.adapter = adapter;
  }
}

describe('the hidden barber type', () => {
  const catalog = { booking_types: [{ id: 1 }, { id: 5 }, { id: 8 }], statuses: [], units: [], departments: [], booking_type_statuses: {} };
  const emptyPage = { data: [], meta: { page: 1, last_page: 1, total: 4 } };

  it('asks every list and dashboard for the shown types once the catalog is known', async () => {
    await answering(() => ({ data: catalog }), () => startupApi.catalog());
    const typesOf = async (call) => (await answering(() => emptyPage, call)).asked[0].params.types;
    expect(await typesOf(() => bookingsApi.list({ open_only: true }))).toBe('1,8');
    expect(await typesOf(() => bookingsApi.list({ types: '5' }))).toBe('1,8');
    expect(await typesOf(() => bookingsApi.list({ types: '1,5' }))).toBe('1');
    expect(await typesOf(() => insightsApi.domainDashboard({ days: 30 }))).toBe('1,8');
    expect(await typesOf(() => insightsApi.bottlenecks({ types: '8' }))).toBe('8');
  });

  it('answers an old link to a barber request as a request that is not there', async () => {
    const barber = await answering(() => ({ data: { uuid: 'b', booking_type_id: 5 } }), () => bookingsApi.get('b'));
    expect(barber.result.failed).toBe(404);
    const car = await answering(() => ({ data: { uuid: 'c', booking_type_id: 1 } }), () => bookingsApi.get('c'));
    expect(car.result).toMatchObject({ uuid: 'c' });
  });

  it('counts what waits for the person without the barber, asking again only when a barber request is open', async () => {
    const overview = (byType, count) => (config) => (config.url.endsWith('/overview') ? { data: { awaiting_me: { count }, by_type: byType, by_type_stage: {} } } : emptyPage);
    const mixed = await answering(overview({ 1: 3, 5: 6 }, 9), () => insightsApi.overview());
    expect(mixed.result.awaiting_me.count).toBe(4);
    expect(mixed.asked[1].params).toMatchObject({ mine: 1, open_only: 1, types: '1' });
    const cars = await answering(overview({ 1: 3 }, 3), () => insightsApi.overview());
    expect([cars.result.awaiting_me.count, cars.asked.length]).toEqual([3, 1]);
    const barberOnly = await answering(overview({ 5: 6 }, 6), () => insightsApi.overview());
    expect([barberOnly.result.awaiting_me.count, barberOnly.asked.length]).toEqual([0, 1]);
  });

  it('can ask for a person\'s own requests of given types', async () => {
    const { asked } = await answering(() => ({ data: [] }), () => requesterApi.myBookings(1, null, undefined, '', [5]));
    expect(asked[0].params).toEqual({ page: 1, status_id: undefined, booking_type_id: [5], serial_number: undefined });
  });
});

describe('settingsApi.get', () => {
  it('asks for the unit\'s card as before, and for one department\'s card with department_id', async () => {
    expect(await askedFor(() => settingsApi.get(1, 8))).toEqual({ method: 'get', url: '/bookings-approver-management/settings/1/8', params: undefined });
    expect(await askedFor(() => settingsApi.get(1, 8, undefined, 2))).toEqual({ method: 'get', url: '/bookings-approver-management/settings/1/8', params: { department_id: 2 } });
  });
});

describe('authApi', () => {
  it('logs in locally with the personal number only', async () => {
    expect(await sentBy(() => authApi.login('9810738'))).toEqual({ method: 'post', url: '/login', body: { personal_number: '9810738' } });
  });

  it('logs in through ADFS by sending the token ADFS handed the page, and nothing else', async () => {
    expect(await sentBy(() => authApi.loginWithToken('token-from-adfs'))).toEqual({ method: 'post', url: '/login', body: { token: 'token-from-adfs' } });
  });
});

describe('bookingsReportApi', () => {
  async function filesFrom(headers, ...calls) {
    const sent = [];
    const adapter = http.defaults.adapter;
    http.defaults.adapter = async (config) => {
      sent.push([config.method, config.url, config.data === undefined ? null : JSON.parse(config.data), config.responseType]);
      return { data: 'the file', status: 200, statusText: 'OK', headers, config };
    };
    try {
      const files = [];
      for (const call of calls) files.push(await call());
      return { sent, files };
    } finally {
      http.defaults.adapter = adapter;
    }
  }

  it('asks for a list with its filters, with or without the details, and for one booking by its key', async () => {
    const { sent } = await filesFrom({}, () => bookingsReportApi.exportExcel({ q: 'דנה' }), () => bookingsReportApi.exportExcel({ booking_type_id: '8' }, { withDetails: true }), () => bookingsReportApi.exportBooking('b1f0'));
    expect(sent).toEqual([
      ['post', '/bookings-admin-management/bookings-report/export', { q: 'דנה' }, 'blob'],
      ['post', '/bookings-admin-management/bookings-report/export', { booking_type_id: '8', with_details: true }, 'blob'],
      ['post', '/bookings-admin-management/bookings-report/b1f0/export', null, 'blob'],
    ]);
  });

  it('keeps the name the server gave the file', async () => {
    const { files } = await filesFrom({ 'content-disposition': 'attachment; filename=booking_100064_2026-12-30_12-00-00.xlsx' }, () => bookingsReportApi.exportBooking('b1f0'));
    expect(files).toEqual([{ blob: 'the file', fileName: 'booking_100064_2026-12-30_12-00-00.xlsx' }]);
    const unnamed = await filesFrom({}, () => bookingsReportApi.exportBooking('b1f0'));
    expect(unnamed.files[0].fileName).toMatch(/^bookings_\d+\.xlsx$/);
  });
});

describe('peopleApi.setUnit', () => {
  const uuid = '70bcaec0-57bd-410d-945a-84a7ecf6da36';

  it('moves a user to another unit with the chosen department', async () => {
    expect(await sentBy(() => peopleApi.setUnit(uuid, 2, 7))).toEqual({
      method: 'put',
      url: `/bookings-super-admin-management/users/${uuid}/unit`,
      body: { unit_id: 2, department_id: 7 },
    });
  });

  it('sends department_id null for "no department"', async () => {
    expect(await sentBy(() => peopleApi.setUnit(uuid, 2, null))).toEqual({
      method: 'put',
      url: `/bookings-super-admin-management/users/${uuid}/unit`,
      body: { unit_id: 2, department_id: null },
    });
  });
});
