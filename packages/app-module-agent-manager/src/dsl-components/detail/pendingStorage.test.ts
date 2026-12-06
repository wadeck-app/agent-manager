import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReplyMessageDto } from './deps.js';
import { dismissPending, resetPending, syncDelivery } from './pending.js';

const DISMISSED_KEY = 'agent-manager.dismissedPending';

const message: ReplyMessageDto = { messageId: 'm-1', sentAt: Date.now(), text: 'salut', imageCount: 0, transportId: 'socket', priority: 'next', state: 'failed', ui: 'failed', reason: 'refused', hint: '' };

beforeEach(() => resetPending());
afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

describe('the dismissed pending messages kept in sessionStorage', () => {
  it('a storage that refuses the write is warned once, with the reason and the consequence', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    dismissPending('s1', 'm1');
    dismissPending('s1', 'm2');
    expect(warn).toHaveBeenCalledTimes(1);
    const text = String(warn.mock.calls[0]?.[0]);
    expect(text).toContain('quota');
    expect(text).toContain('dismissal');
    expect(text).toContain('Allow site data');
  });

  it('a storage that cannot be read is warned once, and nothing is treated as dismissed', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    syncDelivery('s1', [message], Date.now());
    syncDelivery('s1', [message], Date.now());
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('denied');
  });

  it('a stored text that is not a list is warned, with the key', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    window.sessionStorage.setItem(DISMISSED_KEY, '{nope');
    syncDelivery('s1', [message], Date.now());
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(DISMISSED_KEY);
  });

  it('a readable storage says nothing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    dismissPending('s1', 'm1');
    syncDelivery('s1', [message], Date.now());
    expect(warn).not.toHaveBeenCalled();
  });
});
