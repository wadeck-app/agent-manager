import { describe, expect, it } from 'vitest';
import { ownedDto } from '@/commons/situations/sessions.js';
import { lastResultNotice } from './lastResultNotice.js';

const result = (overrides: Partial<NonNullable<ReturnType<typeof ownedDto>['lastResult']>> = {}) => ({ subtype: 'success', isError: true, at: 5, ...overrides });

describe('lastResultNotice', () => {
  it('says nothing without a result, and nothing for a result that is not an error', () => {
    expect(lastResultNotice(ownedDto())).toBeUndefined();
    expect(lastResultNotice(ownedDto({ lastResult: result({ isError: false, text: 'done' }) }))).toBeUndefined();
  });

  it('shows the raw text of an unknown error as it is, with no invented fix', () => {
    const item = lastResultNotice(ownedDto({ lastResult: result({ text: 'API Error: 500 boom' }) }));
    expect(item).toMatchObject({ key: 'last-result', tone: 'error' });
    expect(item?.details).toContain('API Error: 500 boom');
    expect(item?.details).not.toContain('launched with');
    expect(item?.fix).toBeUndefined();
  });

  it('points at the model when the error text names the model the session was launched with', () => {
    const item = lastResultNotice(ownedDto({ model: 'claude-haiku-4-5', lastResult: result({ text: 'There is an issue with claude-haiku-4-5' }) }));
    expect(item?.details).toContain('There is an issue with claude-haiku-4-5');
    expect(item?.details).toContain('launched with claude-haiku-4-5');
    expect(item?.details).toContain('another model');
  });

  it('says so when the daemon kept no error text, with the subtype', () => {
    const item = lastResultNotice(ownedDto({ lastResult: result({ subtype: 'error_during_execution' }) }));
    expect(item?.details).toContain('no error text');
    expect(item?.details).toContain('error_during_execution');
  });
});
