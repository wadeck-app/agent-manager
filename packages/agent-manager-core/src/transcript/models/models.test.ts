import { describe, expect, it } from 'vitest';
import { AUTO_COMPACT_BUFFER, compactAtOf, contextWindowOf, describeModel, describeModelName, launchModelChoices, MODEL_TABLE, modelFamilyOf, parseModelId, resumeModelArg, sameModel } from './models.js';
import { assertModel } from '#launch/streamjson/streamJsonArgs.js';

// Every id spelling below was observed on real transcripts (research/statusline-data-in-transcripts.md).
describe('parseModelId', () => {
  it.each([
    ['claude-sonnet-5-5', 'claude-sonnet-5-5', undefined],
    ['us.anthropic.claude-sonnet-5-5', 'claude-sonnet-5-5', undefined],
    ['us.anthropic.claude-opus-5-5[1m]', 'claude-opus-5-5', '1m'],
    ['claude-haiku-4-5-20251001', 'claude-haiku-4-5', undefined],
    ['anthropic.claude-haiku-4-5-20251001-v1:0', 'claude-haiku-4-5', undefined],
    ['us.anthropic.claude-haiku-4-5-20251001-v1:0', 'claude-haiku-4-5', undefined],
    ['us.anthropic.claude-sonnet-4-20250514-v1:0', 'claude-sonnet-4', undefined],
    ['claude-sonnet-4-6[1m]', 'claude-sonnet-4-6', '1m'],
    ['claude-3-5-haiku@20241022', 'claude-3-5-haiku', undefined],
  ])('%s', (raw, canonical, tag) => {
    expect(parseModelId(raw)).toEqual(tag === undefined ? { canonical } : { canonical, tag });
  });

  it('compares models without the region, the date and the tag', () => {
    expect(sameModel('claude-sonnet-5', 'us.anthropic.claude-sonnet-5')).toBe(true);
    expect(sameModel('claude-sonnet-5', 'claude-sonnet-5-5')).toBe(false);
    expect(sameModel('claude-opus-5-5', 'us.anthropic.claude-opus-5-5[1m]')).toBe(true);
  });
});

describe('describeModel', () => {
  it('every row of the table gives its name for every spelling of its id', () => {
    for (const row of MODEL_TABLE) {
      expect(describeModel(row.canonical)).toEqual({ id: row.canonical, displayName: row.name, known: true });
      expect(describeModel(`us.anthropic.${row.canonical}`).displayName).toBe(row.name);
    }
  });

  it('the name Claude Code wrote wins, and a [1m] id without it gets the 1M suffix', () => {
    expect(describeModel('us.anthropic.claude-opus-5-5[1m]', 'Opus 5.5 (1M context)')).toEqual({ id: 'us.anthropic.claude-opus-5-5[1m]', displayName: 'Opus 5.5 (1M context)', known: true });
    expect(describeModel('claude-opus-5-5[1m]').displayName).toBe('Opus 5.5 (1M context)');
  });

  it('an id that is not in the table is shown raw with known: false (an alias, a future model)', () => {
    expect(describeModel('claude-sonnet-9-9')).toEqual({ id: 'claude-sonnet-9-9', displayName: 'claude-sonnet-9-9', known: false });
    expect(describeModel('haiku')).toEqual({ id: 'haiku', displayName: 'haiku', known: false });
    // A name from Claude Code for a model the table does not know is kept, still flagged.
    expect(describeModel('claude-sonnet-9-9', 'Sonnet 9.9')).toEqual({ id: 'claude-sonnet-9-9', displayName: 'Sonnet 9.9', known: false });
  });

  it('a model known by name only (the /model stdout)', () => {
    expect(describeModelName('Haiku 5.5')).toEqual({ displayName: 'Haiku 5.5', known: true });
    expect(describeModelName('Opus 5 (1M context)')).toEqual({ displayName: 'Opus 5 (1M context)', known: true });
    expect(describeModelName('Mystery 1')).toEqual({ displayName: 'Mystery 1', known: false });
  });
});

describe('contextWindowOf', () => {
  it('the [1m] tag and the "(1M context)" name mean 1M', () => {
    expect(contextWindowOf({ id: 'us.anthropic.claude-opus-5-5[1m]' }, 10)).toMatchObject({ tokens: 1_000_000, source: 'id-tag' });
    expect(contextWindowOf({ id: 'claude-opus-5-5', displayName: 'Opus 5.5 (1M context)' }, 10)).toMatchObject({ tokens: 1_000_000, source: 'marketing-name' });
  });

  it('a model proven above 200k without the tag (Sonnet 5.5) is 1M, the others default to 200k', () => {
    expect(contextWindowOf({ id: 'claude-sonnet-5-5' }, 10)).toMatchObject({ tokens: 1_000_000, source: 'table-proven' });
    expect(contextWindowOf({ id: 'claude-haiku-4-5-20251001' }, 10)).toMatchObject({ tokens: 200_000, source: 'default' });
    expect(contextWindowOf(undefined, undefined)).toMatchObject({ tokens: 200_000, source: 'default' });
  });

  it('the models the docs say run 1M by default (Opus 4.7+, Haiku 5.5, Fable) are 1M without the tag; Sonnet 4.6 and Opus 4.6 are not', () => {
    for (const id of ['claude-opus-4-8', 'claude-opus-4-7', 'claude-opus-5', 'claude-haiku-5-5', 'claude-fable-5-1']) {
      expect(contextWindowOf({ id }, 10), id).toMatchObject({ tokens: 1_000_000, source: 'table-documented' });
    }
    for (const id of ['claude-sonnet-4-6', 'claude-opus-4-6']) {
      expect(contextWindowOf({ id }, 10), id).toMatchObject({ tokens: 200_000, source: 'default' });
    }
  });

  it('auto-compact fires AUTO_COMPACT_BUFFER (33k) below the window: 967k for 1M (docs), 167k for 200k (measured on auto compactions)', () => {
    expect(AUTO_COMPACT_BUFFER).toBe(33_000);
    expect(compactAtOf(1_000_000)).toBe(967_000);
    expect(compactAtOf(200_000)).toBe(167_000);
    expect(contextWindowOf({ id: 'claude-sonnet-5-5' }, 10).compactAtTokens).toBe(967_000);
    expect(contextWindowOf(undefined, undefined).compactAtTokens).toBe(167_000);
  });

  it('a context above 200k cannot be a 200k window: 1M, with the reason', () => {
    const window = contextWindowOf({ id: 'claude-sonnet-4-6' }, 300_000);
    expect(window).toMatchObject({ tokens: 1_000_000, source: 'observed-over-default' });
    expect(window.note).toContain('300000');
  });
});

// Measured (research/resume-model.md): on Bedrock the bare id of a transcript and the canonical id are refused by `claude --model`, the alias works.
describe('resumeModelArg', () => {
  it.each([
    ['anthropic.claude-haiku-4-5-20251001-v1:0', 'haiku'],
    ['us.anthropic.claude-haiku-4-5-20251001-v1:0', 'haiku'],
    ['claude-haiku-4-5', 'haiku'],
    ['claude-3-5-haiku@20241022', 'haiku'],
    ['claude-sonnet-5-5', 'sonnet'],
    ['us.anthropic.claude-opus-5-5[1m]', 'opus'],
  ])('%s is passed as the alias %s, and the note says so', (raw, alias) => {
    const out = resumeModelArg(raw);
    expect(out.model).toBe(alias);
    expect(out.note).toContain(raw);
    expect(out.note).toContain(`alias ${alias}`);
  });

  it('an alias already is the safe value: passed as is, no note', () => {
    expect(resumeModelArg('haiku')).toEqual({ model: 'haiku' });
  });

  it('a family without alias is not passed, and the note gives the model and the reason', () => {
    const out = resumeModelArg('claude-fable-5-1');
    expect(out.model).toBeUndefined();
    expect(out.note).toMatch(/^the model of the conversation \(claude-fable-5-1\) was not passed to the resume: .+; Claude Code uses its default model$/);
  });

  it('a value that could become a flag is not passed', () => {
    const out = resumeModelArg('--dangerously-skip-permissions');
    expect(out.model).toBeUndefined();
    expect(out.note).toContain('was not passed');
  });
});

describe('launchModelChoices', () => {
  it('offers the three latest aliases first, then the 5.x versions of the table with their canonical id', () => {
    const values = launchModelChoices().map((choice) => choice.value);
    expect(values.slice(0, 3)).toEqual(['haiku', 'sonnet', 'opus']);
    expect(values.slice(3)).toEqual(MODEL_TABLE.filter((row) => /^claude-[a-z]+-5(-\d+)?$/.test(row.canonical)).map((row) => row.canonical));
    expect(values).toContain('claude-haiku-5-5');
    expect(values).toContain('claude-sonnet-5-5');
  });

  it('never offers a 4.x or older id (they need a dated provider id, #190)', () => {
    expect(launchModelChoices().filter((choice) => /-4(-|$)|claude-3/.test(choice.value))).toEqual([]);
  });

  it('labels a version with the name of the table and gives a short hint', () => {
    const sonnet = launchModelChoices().find((choice) => choice.value === 'claude-sonnet-5-5');
    expect(sonnet).toMatchObject({ label: 'Sonnet 5.5' });
    expect(sonnet?.hint).toContain('claude-sonnet-5-5');
    expect(sonnet?.hint.length).toBeLessThan(160);
    const alias = launchModelChoices().find((choice) => choice.value === 'haiku');
    expect(alias?.label).toBe('Haiku (latest)');
    expect(alias?.hint).toContain('latest');
  });

  it('every value is accepted by the --model shape check of the daemon', () => {
    for (const choice of launchModelChoices()) {
      expect(() => assertModel(choice.value)).not.toThrow();
    }
  });
});

describe('modelFamilyOf', () => {
  it.each([
    ['anthropic.claude-haiku-4-5-20251001-v1:0', 'haiku'],
    ['us.anthropic.claude-opus-5-5[1m]', 'opus'],
    ['claude-sonnet-5-5', 'sonnet'],
    ['claude-fable-5-1', 'fable'],
    ['some-other-model', undefined],
    ['claude-opuscule-2', undefined],
    ['my-sonnetry', undefined],
  ])('%s', (raw, family) => {
    expect(modelFamilyOf(raw)).toBe(family);
  });
});
