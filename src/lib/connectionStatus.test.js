import { describe, expect, it, vi } from 'vitest';
import { watchBrowserConnection } from './connectionStatus';

function browser(connected = true) {
  const target = new EventTarget();
  let online = connected;
  return {
    target,
    readOnline: () => online,
    disconnect() { online = false; target.dispatchEvent(new Event('offline')); },
    reconnect() { online = true; target.dispatchEvent(new Event('online')); },
    changeWithoutEvent(value) { online = value; },
  };
}

describe('browser connection screen', () => {
  it('leaves a connected page alone on startup', () => {
    const onChange = vi.fn();
    const observer = watchBrowserConnection(onChange, browser());
    expect(onChange.mock.calls).toEqual([[true]]);
    observer.stop();
  });

  it('detects a page that hydrates while already offline', () => {
    const onChange = vi.fn();
    const observer = watchBrowserConnection(onChange, browser(false));
    expect(onChange).toHaveBeenLastCalledWith(false);
    observer.stop();
  });

  it('covers a disconnected page and restores it automatically on reconnect, including a second outage', () => {
    const network = browser();
    const onChange = vi.fn();
    const observer = watchBrowserConnection(onChange, network);
    network.disconnect(); network.reconnect(); network.disconnect(); network.reconnect();
    expect(onChange.mock.calls.map(([online]) => online)).toEqual([true, false, true, false, true]);
    observer.stop();
  });

  it('allows a manual connection check if the browser did not send its event', () => {
    const network = browser(false);
    const onChange = vi.fn();
    const observer = watchBrowserConnection(onChange, network);
    expect(observer.check()).toBe(false);
    network.changeWithoutEvent(true);
    expect(observer.check()).toBe(true);
    expect(onChange).toHaveBeenLastCalledWith(true);
    observer.stop();
  });

  it('removes its listeners and ignores late updates after unmount', () => {
    const network = browser();
    const onChange = vi.fn();
    const observer = watchBrowserConnection(onChange, network);
    observer.stop(); onChange.mockClear();
    network.disconnect(); network.reconnect(); observer.check();
    expect(onChange).not.toHaveBeenCalled();
  });
});
