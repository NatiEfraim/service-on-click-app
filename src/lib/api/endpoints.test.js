import { describe, expect, it } from 'vitest';
import { http } from './client';
import { authApi, peopleApi } from './endpoints';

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

describe('authApi', () => {
  it('logs in locally with the personal number only', async () => {
    expect(await sentBy(() => authApi.login('9810738'))).toEqual({ method: 'post', url: '/login', body: { personal_number: '9810738' } });
  });

  it('logs in through ADFS by sending the token ADFS handed the page, and nothing else', async () => {
    expect(await sentBy(() => authApi.loginWithToken('token-from-adfs'))).toEqual({ method: 'post', url: '/login', body: { token: 'token-from-adfs' } });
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
