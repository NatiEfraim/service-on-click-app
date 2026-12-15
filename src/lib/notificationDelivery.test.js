import { describe, expect, it, vi } from 'vitest';
import { deliverNotification } from './notificationDelivery';

describe('notification session lifetime', () => {
  it('does not show old request details when the session ends during a lookup', async () => {
    let finish;
    const lookup = new Promise((resolve) => { finish = resolve; });
    const controller = new AbortController();
    const create = vi.fn();
    const delivery = deliverNotification(() => lookup, create, controller.signal, () => true);
    controller.abort();
    finish({ title: 'Private request details' });
    await delivery;
    expect(create).not.toHaveBeenCalled();
  });

  it('checks browser opt-in again after asynchronous lookup', async () => {
    const create = vi.fn();
    await deliverNotification(async () => ({ title: 'Request' }), create, new AbortController().signal, () => false);
    expect(create).not.toHaveBeenCalled();
  });

  it('closes an existing desktop notification when its session becomes stale', async () => {
    const controller = new AbortController();
    const note = new EventTarget();
    note.close = vi.fn();
    await deliverNotification(async () => ({ title: 'Request' }), () => note, controller.signal, () => true);
    controller.abort();
    expect(note.close).toHaveBeenCalledOnce();
  });
});
