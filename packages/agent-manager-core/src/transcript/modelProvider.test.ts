import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { detectModelProvider, modelProviderReport, olderVersionChoices, readObservedModelIds } from './modelProvider.js';

const HAIKU_US = 'us.anthropic.claude-haiku-4-5-20251001-v1:0';

describe('detectModelProvider', () => {
  it('the Bedrock flag of the daemon env decides', () => {
    const found = detectModelProvider({ env: { CLAUDE_CODE_USE_BEDROCK: 'true' }, observedIds: [] });
    expect(found.kind).toBe('bedrock');
    expect(found.evidence.join(' ')).toContain('CLAUDE_CODE_USE_BEDROCK');
  });

  it('the env block of settings.json decides when the env has nothing', () => {
    const found = detectModelProvider({ env: {}, settingsEnv: { CLAUDE_CODE_USE_BEDROCK: '1' }, observedIds: [] });
    expect(found.kind).toBe('bedrock');
    expect(found.evidence.join(' ')).toContain('settings.json');
  });

  it('Vertex and Foundry flags', () => {
    expect(detectModelProvider({ env: { CLAUDE_CODE_USE_VERTEX: '1' }, observedIds: [] }).kind).toBe('vertex');
    expect(detectModelProvider({ env: { CLAUDE_CODE_USE_FOUNDRY: 'yes' }, observedIds: [] }).kind).toBe('foundry');
  });

  it('a falsy flag counts for nothing', () => {
    expect(detectModelProvider({ env: { CLAUDE_CODE_USE_BEDROCK: '0' }, observedIds: [] }).kind).toBe('unknown');
    expect(detectModelProvider({ env: { CLAUDE_CODE_USE_BEDROCK: '' }, observedIds: [] }).kind).toBe('unknown');
  });

  it('an unreadable flag value makes the provider unknown and names the flag', () => {
    const found = detectModelProvider({ env: { CLAUDE_CODE_USE_BEDROCK: 'maybe' }, observedIds: [] });
    expect(found.kind).toBe('unknown');
    expect(found.evidence.join(' ')).toContain('CLAUDE_CODE_USE_BEDROCK');
  });

  it('two providers, or env and settings that disagree, are unknown with the conflict named', () => {
    const two = detectModelProvider({ env: { CLAUDE_CODE_USE_BEDROCK: '1', CLAUDE_CODE_USE_VERTEX: '1' }, observedIds: [] });
    expect(two.kind).toBe('unknown');
    expect(two.evidence.join(' ')).toMatch(/conflict/i);
    const split = detectModelProvider({ env: { CLAUDE_CODE_USE_BEDROCK: '1' }, settingsEnv: { CLAUDE_CODE_USE_VERTEX: '1' }, observedIds: [] });
    expect(split.kind).toBe('unknown');
  });

  it('the same flag in env and settings is one provider', () => {
    expect(detectModelProvider({ env: { CLAUDE_CODE_USE_BEDROCK: 'true' }, settingsEnv: { CLAUDE_CODE_USE_BEDROCK: 'true' }, observedIds: [] }).kind).toBe('bedrock');
  });

  it('a flag against a transcript of another provider is a conflict', () => {
    expect(detectModelProvider({ env: { CLAUDE_CODE_USE_VERTEX: '1' }, observedIds: [HAIKU_US] }).kind).toBe('unknown');
  });

  it('without a flag the transcripts decide only when they agree', () => {
    expect(detectModelProvider({ env: {}, observedIds: [HAIKU_US, 'claude-sonnet-5-5'] }).kind).toBe('bedrock');
    expect(detectModelProvider({ env: {}, observedIds: ['claude-haiku-4-5@20251001'] }).kind).toBe('vertex');
    expect(detectModelProvider({ env: {}, observedIds: [HAIKU_US, 'claude-haiku-4-5@20251001'] }).kind).toBe('unknown');
  });

  it('bare ids never prove the first-party API', () => {
    const found = detectModelProvider({ env: {}, observedIds: ['claude-sonnet-5-5', 'claude-haiku-4-5-20251001'] });
    expect(found.kind).toBe('unknown');
  });

  it('a settings.json that could not be read is evidence, never silence', () => {
    const found = detectModelProvider({ env: {}, settingsProblem: 'invalid JSON', observedIds: [] });
    expect(found.kind).toBe('unknown');
    expect(found.evidence.join(' ')).toContain('invalid JSON');
  });

  it('never puts a value other than a provider flag in the evidence', () => {
    const found = detectModelProvider({ env: { CLAUDE_CODE_USE_BEDROCK: 'true', AWS_SECRET_ACCESS_KEY: 'topsecret', ANTHROPIC_API_KEY: 'sk-x' }, settingsEnv: { ANTHROPIC_AUTH_TOKEN: 'tokvalue' }, observedIds: [] });
    expect(JSON.stringify(found)).not.toMatch(/topsecret|sk-x|tokvalue/);
  });
});

describe('olderVersionChoices', () => {
  const bedrock = { kind: 'bedrock' as const, evidence: [] };

  it('offers an older model only with the region-prefixed id a transcript carries', () => {
    const { choices } = olderVersionChoices(bedrock, [HAIKU_US, 'anthropic.claude-haiku-4-5-20251001-v1:0', 'us.anthropic.claude-sonnet-5-5']);
    expect(choices).toEqual([{ value: HAIKU_US, label: 'Haiku 4.5 (Bedrock id)', hint: expect.stringContaining(HAIKU_US) }]);
  });

  it('a bare id is not offered, and a tag is removed from the offered id', () => {
    expect(olderVersionChoices(bedrock, ['anthropic.claude-haiku-4-5-20251001-v1:0']).choices).toEqual([]);
    expect(olderVersionChoices(bedrock, ['us.anthropic.claude-opus-4-6[1m]']).choices[0]?.value).toBe('us.anthropic.claude-opus-4-6');
  });

  it('the first id seen (newest) wins for a model', () => {
    expect(olderVersionChoices(bedrock, ['eu.anthropic.claude-haiku-4-5-20251001-v1:0', HAIKU_US]).choices[0]?.value).toBe('eu.anthropic.claude-haiku-4-5-20251001-v1:0');
  });

  it('an id the table does not know is not offered', () => {
    expect(olderVersionChoices(bedrock, ['us.anthropic.claude-mystery-9']).choices).toEqual([]);
  });

  it('says why nothing is offered, with the fix, for each provider state', () => {
    const none = olderVersionChoices(bedrock, ['us.anthropic.claude-sonnet-5-5']);
    expect(none.choices).toEqual([]);
    expect(none.note).toMatch(/Bedrock/);
    const unknown = olderVersionChoices({ kind: 'unknown', evidence: [] }, [HAIKU_US]);
    expect(unknown.choices).toEqual([]);
    expect(unknown.note).toMatch(/provider unknown: set CLAUDE_CODE_USE_BEDROCK/);
    expect(olderVersionChoices({ kind: 'vertex', evidence: [] }, []).note).toMatch(/Vertex/);
    expect(olderVersionChoices({ kind: 'foundry', evidence: [] }, []).note).toMatch(/Foundry/);
  });
});

describe('readObservedModelIds and modelProviderReport', () => {
  const dirs: string[] = [];
  afterEach(async () => {
    await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })));
  });
  const temp = async (): Promise<string> => {
    const dir = await mkdtemp(join(tmpdir(), 'am-provider-'));
    dirs.push(dir);
    return dir;
  };
  const transcript = async (projects: string, project: string, name: string, models: string[], ageSeconds: number): Promise<void> => {
    await mkdir(join(projects, project), { recursive: true });
    const file = join(projects, project, name);
    await writeFile(file, models.map((model) => JSON.stringify({ type: 'assistant', message: { model } })).join('\n') + '\n');
    const when = new Date(Date.now() - ageSeconds * 1000);
    await utimes(file, when, when);
  };

  it('lists ids newest file first, without duplicates, ignoring <synthetic>, only from the newest files', async () => {
    const projects = await temp();
    await transcript(projects, 'a', 'old.jsonl', ['eu.anthropic.claude-haiku-4-5-20251001-v1:0'], 500);
    await transcript(projects, 'a', 'new.jsonl', [HAIKU_US, HAIKU_US, '<synthetic>'], 10);
    await transcript(projects, 'b', 'mid.jsonl', ['claude-sonnet-5-5'], 100);
    expect(await readObservedModelIds({ projectsDir: projects })).toEqual([HAIKU_US, 'claude-sonnet-5-5', 'eu.anthropic.claude-haiku-4-5-20251001-v1:0']);
    expect(await readObservedModelIds({ projectsDir: projects, maxFiles: 1 })).toEqual([HAIKU_US]);
  });

  it('also reads requestedModel', async () => {
    const projects = await temp();
    await mkdir(join(projects, 'a'), { recursive: true });
    await writeFile(join(projects, 'a', 's.jsonl'), `${JSON.stringify({ type: 'system', requestedModel: HAIKU_US })}\n`);
    expect(await readObservedModelIds({ projectsDir: projects })).toEqual([HAIKU_US]);
  });

  it('a missing projects folder is an explicit error', async () => {
    await expect(readObservedModelIds({ projectsDir: join(await temp(), 'nope') })).rejects.toThrow(/projects/i);
  });

  it('the report reads settings.json env (read-only) and the transcripts', async () => {
    const home = await temp();
    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'settings.json'), JSON.stringify({ env: { CLAUDE_CODE_USE_BEDROCK: 'true', AWS_PROFILE: 'p' } }));
    await transcript(join(home, '.claude', 'projects'), 'a', 's.jsonl', [HAIKU_US], 5);
    const report = await modelProviderReport({ env: {}, home });
    expect(report.provider.kind).toBe('bedrock');
    expect(report.choices.map((choice) => choice.value)).toEqual([HAIKU_US]);
    expect(JSON.stringify(report)).not.toContain('AWS_PROFILE');
  });

  it('an unreadable settings.json and a missing projects folder become evidence and a note, not a throw', async () => {
    const home = await temp();
    await mkdir(join(home, '.claude'), { recursive: true });
    await writeFile(join(home, '.claude', 'settings.json'), '{ nope');
    const report = await modelProviderReport({ env: {}, home });
    expect(report.provider.kind).toBe('unknown');
    expect(report.provider.evidence.join(' ')).toMatch(/settings\.json/);
    expect(report.provider.evidence.join(' ')).toMatch(/projects/i);
    expect(report.choices).toEqual([]);
    expect(report.note).toMatch(/provider unknown/);
  });
});
