import { describe, expect, it } from 'vitest';
import type { LogEntry } from '#dsl-components/detail/deps.js';
import { describeEntry } from './rowModel.js';
import { systemParts } from './systemModel.js';
import type { SystemEntry } from './grouping.js';

// One blocking Stop hook used to draw three rows full of internals: the feedback ("Added by the harness"), a hook line with its raw id and attachment type,
// and the stop-hook summary. The user asked for a concise, clean version.
const base = { offset: 0, timestamp: 1_000 };
const blockingHook = { ...base, key: 'h1', kind: 'hook', hookEvent: 'Stop', hookName: 'Stop', outcome: 'other', attachmentType: 'hook_blocking_error', toolUseId: '6d81c82b-131a-4e47-be0b-7893fab28506' } as unknown as SystemEntry;
const stopSummary = { ...base, key: 'n1', kind: 'system-notice', noticeKind: 'stop-hook', subtype: 'stop_hook_summary', level: 'suggestion', text: '', hookErrorCount: 1 } as unknown as SystemEntry;
const feedback = {
  ...base,
  key: 'p1',
  kind: 'user-prompt',
  uuid: 'u1',
  source: 'injected',
  queued: false,
  isMeta: true,
  text: 'Stop hook feedback:\nROLE CHECK (role-autonomous-worker): your last message ends with a question or an offer.',
  textTruncated: false,
  images: [],
} as unknown as LogEntry;

describe('a blocking Stop hook in the log', () => {
  it('its hook line shows no internals: no raw id, no attachment type, nothing to open', () => {
    const model = describeEntry(blockingHook as LogEntry);
    expect(model.expandable).toBe(false);
    expect(model.summary).not.toMatch(/unknown outcome/);
    expect(model.summary).toContain('blocked');
  });

  it('the run says the stop-hook error once: the hook line is not repeated beside its own summary', () => {
    expect(systemParts([blockingHook, stopSummary]).map((part) => part.text)).toEqual(['stop-hook: 1 hook error(s)']);
  });

  it('a Stop hook line alone (no summary in the run) is still said', () => {
    expect(systemParts([blockingHook]).map((part) => part.text)).toEqual(['Stop']);
  });

  it('the feedback sent back to the agent is named for what it is, with its own text as the summary', () => {
    const model = describeEntry(feedback);
    expect(model.label).toBe('Stop hook feedback');
    expect(model.summary).toMatch(/^ROLE CHECK/);
    expect(model.summary).not.toMatch(/^Stop hook feedback/);
  });
});
