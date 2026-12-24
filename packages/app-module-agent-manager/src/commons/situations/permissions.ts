import type { GrantDto, GuardrailsOverviewDto, SessionBlocksDto } from '@/dsl-components/shared.js';

/** A GET /guardrails/overview answer with these grants and counters (tests). */
export const overview = (grants: GrantDto[], sessions: SessionBlocksDto[] = []): GuardrailsOverviewDto => ({
  ok: true,
  generatedAt: 'x',
  killSwitch: { active: false, path: '', errorText: '' },
  projects: [],
  sourcesText: [], daemonDown: false,
  grants,
  sessions,
  configs: [],
  problems: [],
  hiddenEntries: 0,
  rulesNote: '',
  formatVersion: 1,
});
