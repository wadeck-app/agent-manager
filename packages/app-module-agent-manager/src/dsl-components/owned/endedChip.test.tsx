import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ownedRow } from '../logic/fixtures.js';
import { ownedStateChip } from '../logic/owned.js';
import type { OwnedExitDto } from '../shared.js';
import { chipClass } from '../ui/Chip.js';
import { hoverTip, liveTooltip } from '../detail/status/liveTooltip.js';
import { HostBadge } from './OwnedChips.js';
import { OwnedStateChip } from './OwnedStateChip.js';

const exit = (over: Partial<OwnedExitDto> = {}): OwnedExitDto => ({ cause: 'closed', code: 0, signal: null, by: 'self', stderrTail: '', at: 1, ...over });
const chipOf = (over: Partial<OwnedExitDto>, resumable = true) => ownedStateChip(ownedRow({ ownedState: 'exited' }), { exit: exit(over), resumable });

describe('the ended-session chip carries the exit record', () => {
  it.each([
    ['closed, code 0', { cause: 'closed', code: 0 }, 'exit:0', 'muted'],
    ['exited, code 0', { cause: 'exited', code: 0 }, 'exit:0', 'muted'],
    ['crashed, code 1', { cause: 'crashed', code: 1 }, 'exit:1', 'warning'],
    ['crashed by a signal', { cause: 'crashed', code: null, signal: 'SIGSEGV' }, 'SIGSEGV', 'warning'],
    ['killed by itself, no code', { cause: 'killed', code: null, signal: null }, 'killed', 'warning'],
    ['killed by the user, no code', { cause: 'killed', code: null, signal: null, by: 'user' }, 'killed', 'muted'],
    ['spawn failed', { cause: 'spawn-failed', code: null }, 'spawn-failed', 'warning'],
    // A deliberate stop stays muted whatever the code (a forced stop on Windows exits 1, SIGTERM gives 143): the banner says "You stopped this session."
    ['stopped by the user, code 1', { cause: 'exited', code: 1, by: 'user' }, 'exit:1', 'muted'],
    ['stopped by the user, code 143', { cause: 'exited', code: 143, by: 'user' }, 'exit:143', 'muted'],
    ['stopped by the daemon shutdown, code 1', { cause: 'exited', code: 1, by: 'daemon-shutdown' }, 'exit:1', 'muted'],
    ['stopped by the daemon shutdown, code 0', { cause: 'closed', code: 0, by: 'daemon-shutdown' }, 'exit:0', 'muted'],
  ] as const)('%s: label %s, tone %s', (_name, over, label, tone) => {
    expect(chipOf(over)).toMatchObject({ label, tone });
  });

  it('the tooltip is the why-and-Resume sentence of the banner', () => {
    expect(chipOf({ by: 'daemon-shutdown' })?.meaning).toBe('The agent-manager daemon was stopped, which closed this session. Nothing is lost: Resume brings the conversation back.');
    expect(chipOf({ by: 'user' })?.meaning).toBe('You stopped this session. Nothing is lost: Resume brings the conversation back.');
    expect(chipOf({ cause: 'crashed', code: 1 })?.meaning).toBe('The claude process crashed (exit code 1). Nothing is lost: Resume brings the conversation back.');
    expect(chipOf({ cause: 'crashed', code: 1 }, false)?.meaning).toBe('The claude process crashed (exit code 1). It cannot be resumed from here.');
  });

  it('without the exit record (not read yet) the chip keeps the generic Exited label', () => {
    expect(ownedStateChip(ownedRow({ ownedState: 'exited' }))).toMatchObject({ label: 'Exited', tone: 'muted' });
  });

  it('an interrupted session keeps its Interrupted label even when an exit is passed', () => {
    expect(ownedStateChip(ownedRow({ ownedState: 'interrupted' }), { exit: exit(), resumable: true })).toMatchObject({ label: 'Interrupted', tone: 'warning' });
  });
});

describe('the host badge has one colour per host', () => {
  const classOf = (host: 'stream-json' | 'hc' | 'bg', textOnly: boolean) => {
    const { container } = render(<HostBadge session={{ launchedBy: 'agent-manager', host }} textOnly={textOnly} />);
    return (container.querySelector('[data-host-badge]') as HTMLElement).className;
  };

  it.each([true, false])('textOnly=%s: Web blue, Terminal green, Background purple, never the neutral chip', (textOnly) => {
    expect(classOf('stream-json', textOnly)).toContain(chipClass('info'));
    expect(classOf('hc', textOnly)).toContain(chipClass('success'));
    expect(classOf('bg', textOnly)).toContain(chipClass('purple'));
    expect(new Set(['stream-json', 'hc', 'bg'].map((host) => classOf(host as 'hc', textOnly))).size).toBe(3);
  });
});

describe('the compact header chip with a long cause', () => {
  const LONG = 'oom-reaped-by-the-kernel-after-a-very-long-memory-spike';
  const mount = () => render(<OwnedStateChip session={ownedRow({ ownedState: 'exited' })} compact ended={{ exit: exit({ cause: LONG, code: null }), resumable: true }} />);

  it('cuts the label with an ellipsis at a maximum width', () => {
    mount();
    const label = document.querySelector('[data-owned-state] [data-chip-label]');
    expect(label?.className).toMatch(/\bmax-w-/);
    expect(label?.className).toMatch(/\btruncate\b/);
    expect(label?.textContent).toBe(LONG);
  });

  it('keeps the full text in the tooltip', () => {
    mount();
    hoverTip(document.querySelector('[data-owned-state]') as HTMLElement);
    expect(liveTooltip().textContent).toContain(LONG);
  });
});
