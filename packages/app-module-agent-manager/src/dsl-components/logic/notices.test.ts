import { beforeEach, describe, expect, it } from 'vitest';
import { DISMISSED_KEY, actionSummary, dismissNotice, fixOf, guardrailsNoticesOf, guardrailsNotices, isDismissed, readDismissed, registryNotices, restoreNotices, workspaceNotices, worstTone, SUMMARY_MAX } from './notices.js';

const DOWN = '2 owned sessions are listed in C:\\cfg\\owned-sessions.json but the daemon is not running: Stop, Resume and Move are unavailable and they show as plain rows. Fix: run `agent-manager start --detach`';
const DOWN_ONE = '1 owned session is listed in C:\\cfg\\owned-sessions.json but the daemon is not running: Stop, Resume and Move are unavailable and it shows as a plain row. Fix: run `agent-manager start --detach`';

beforeEach(() => window.sessionStorage.clear());

describe('fixOf', () => {
  it('takes the first command between backticks', () => {
    expect(fixOf(DOWN)).toBe('agent-manager start --detach');
  });
  it('is undefined when the text holds no command', () => {
    expect(fixOf('nothing to run here')).toBeUndefined();
  });
});

describe('workspaceNotices', () => {
  const none = { ownedDownText: '', ownedStateErrorText: '', unreadableText: '', guardrailsErrorText: '', userStateError: '' };
  it('is empty when there is nothing to say', () => {
    expect(workspaceNotices(none)).toEqual([]);
  });
  it('says the daemon is off in one short sentence, with the copyable fix and the full text as details', () => {
    const [notice] = workspaceNotices({ ...none, ownedDownText: DOWN });
    expect(notice).toMatchObject({ summary: 'Daemon off: 2 owned sessions unavailable', fix: 'agent-manager start --detach', details: DOWN, tone: 'warning' });
    expect(workspaceNotices({ ...none, ownedDownText: DOWN_ONE })[0]?.summary).toBe('Daemon off: 1 owned session unavailable');
  });
  it('a daemon that runs but fails is not called off', () => {
    const text = '1 owned session is listed in X but the daemon cannot be asked (boom): Stop are unavailable. Fix: restart it';
    expect(workspaceNotices({ ...none, ownedDownText: text })[0]?.summary).toBe('Daemon not answering: 1 owned session unavailable');
  });
  it('every summary stays within the limit and every message keeps its full text', () => {
    const all = workspaceNotices({ ownedDownText: DOWN, ownedStateErrorText: 'x'.repeat(400), unreadableText: '3 registry files could not be read, the sessions in them are not shown: a (b)', guardrailsErrorText: 'g'.repeat(300), userStateError: 'u'.repeat(300) });
    expect(all).toHaveLength(5);
    for (const notice of all) {
      expect(notice.summary.length).toBeLessThanOrEqual(SUMMARY_MAX);
      expect(notice.details.length).toBeGreaterThan(notice.summary.length);
    }
    expect(all.map((notice) => notice.summary)).toContain('3 registry files unreadable');
  });
});

describe('registryNotices and guardrailsNotices', () => {
  it('the table page: the registry error is an error, the unreadable files a warning', () => {
    const items = registryNotices({ errorText: 'The folder C:\\x cannot be read. Fix it.', unreadableText: '1 registry file could not be read, the sessions in them are not shown: a (b)' });
    expect(items.map((item) => [item.tone, item.summary])).toEqual([['error', 'Sessions cannot be listed'], ['warning', '1 registry file unreadable']]);
  });
  it('the guardrails page: one notice per problem, the file in the details', () => {
    const items = guardrailsNotices({ errorText: '', killSwitchError: 'cannot read kill switch', problems: [{ file: '/a/rules.json', message: 'not valid JSON', hint: 'Fix it.' }] });
    expect(items).toHaveLength(2);
    expect(items[1]?.details).toContain('/a/rules.json');
    expect(items[1]?.details).toContain('Fix it.');
    expect(items[1]?.summary.length).toBeLessThanOrEqual(SUMMARY_MAX);
  });
});

describe('workspaceNotices: daemon older than the installed build (D62)', () => {
  const none = { ownedDownText: '', ownedStateErrorText: '', unreadableText: '', guardrailsErrorText: '', userStateError: '' };
  const STALE = 'daemon runs 2026.12.6-129, installed 2026.12.6-141: restart it to load the new version: agent-manager stop, then agent-manager start --detach (live Web sessions are closed by stop and can be resumed)';

  it('one warning with the sentence as details and the two commands to copy', () => {
    const [notice] = workspaceNotices({ ...none, daemonStaleText: STALE });
    expect(notice).toMatchObject({ key: 'daemon-stale', tone: 'warning', summary: 'Daemon runs an older version than installed', details: STALE, fix: 'agent-manager stop && agent-manager start --detach' });
    expect(notice?.summary.length).toBeLessThanOrEqual(SUMMARY_MAX);
  });

  it('empty or absent: nothing', () => {
    expect(workspaceNotices({ ...none, daemonStaleText: '' })).toEqual([]);
    expect(workspaceNotices(none)).toEqual([]);
  });

  it('a sentence that is not the comparison (installed version unreadable) gets its own title', () => {
    const [notice] = workspaceNotices({ ...none, daemonStaleText: 'The daemon runs 2026.12.6-129 but the installed version cannot be read, so ...' });
    expect(notice?.summary).toBe('Daemon version not checked');
  });
});

describe('dismissal', () => {
  it('is remembered per message text for the browser session and comes back when the text changes', () => {
    const [notice] = workspaceNotices({ ownedDownText: DOWN, ownedStateErrorText: '', unreadableText: '', guardrailsErrorText: '', userStateError: '' });
    expect(isDismissed(notice!, readDismissed().dismissed)).toBe(false);
    dismissNotice(notice!);
    expect(isDismissed(notice!, readDismissed().dismissed)).toBe(true);
    expect(isDismissed({ ...notice!, details: DOWN.replace('2 owned', '3 owned') }, readDismissed().dismissed)).toBe(false);
    expect(readDismissed().problem).toBe('');
  });
  it('a storage that throws means nothing is dismissed (the notice stays visible) AND says why', () => {
    const real = Storage.prototype.getItem;
    Storage.prototype.getItem = () => {
      throw new Error('denied');
    };
    try {
      const read = readDismissed();
      expect(read.dismissed).toEqual([]);
      expect(read.problem).toContain('denied');
      expect(read.problem).toContain('Allow site data');
    } finally {
      Storage.prototype.getItem = real;
    }
  });
  it('a stored text that is not a list of strings means nothing is dismissed AND says so', () => {
    window.sessionStorage.setItem(DISMISSED_KEY, '{nope');
    expect(readDismissed().problem).toContain(DISMISSED_KEY);
    window.sessionStorage.setItem(DISMISSED_KEY, '{"a":1}');
    expect(readDismissed().problem).toContain(DISMISSED_KEY);
    window.sessionStorage.removeItem(DISMISSED_KEY);
  });
});

describe('dismissal that the browser refuses', () => {
  it('dismissNotice says it was stored, or why it was not (never silent)', () => {
    const [notice] = workspaceNotices({ ownedDownText: DOWN, ownedStateErrorText: '', unreadableText: '', guardrailsErrorText: '', userStateError: '' });
    expect(dismissNotice(notice!)).toEqual({ stored: true });
    const real = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error('quota exceeded');
    };
    try {
      expect(dismissNotice(notice!)).toEqual({ stored: false, reason: 'quota exceeded' });
    } finally {
      Storage.prototype.setItem = real;
    }
    expect(restoreNotices()).toEqual({ stored: true });
  });
});

describe('worstTone', () => {
  const item = (tone: 'error' | 'warning' | 'info') => ({ key: tone, tone, summary: 's', details: 'd' });
  it('is the most severe tone of the list: error, then warning, then info', () => {
    expect(worstTone([item('info'), item('warning')])).toBe('warning');
    expect(worstTone([item('warning'), item('error'), item('info')])).toBe('error');
    expect(worstTone([item('info')])).toBe('info');
  });
});

describe('guardrailsNoticesOf', () => {
  it('reads the overview answer of the page source: a failed answer is one error, an answer holds its problems, loading says nothing', () => {
    expect(guardrailsNoticesOf(undefined)).toEqual([]);
    expect(guardrailsNoticesOf({ ok: false, errorText: 'cannot read' }).map((n) => n.key)).toEqual(['overview-error']);
    const overview = { ok: true, killSwitch: { active: false, path: 'p', errorText: '' }, problems: [{ file: '/a/rules.json', message: 'x', hint: 'y' }] };
    expect(guardrailsNoticesOf(overview as never).map((n) => n.key)).toEqual(['problem-0']);
  });
});

describe('actionSummary', () => {
  it('keeps what failed and drops the long reason', () => {
    expect(actionSummary('Could not pin the session: the state file is not valid JSON')).toBe('Could not pin the session');
    expect(actionSummary('x'.repeat(200)).length).toBeLessThanOrEqual(SUMMARY_MAX);
  });
});
