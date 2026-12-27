import { useMemo } from 'react';
import type { SessionRulesDto } from '#dsl-components/detail/deps.js';
import { useGuardrailsFeed, type RulesSourceValue } from '../GuardrailsFeedContext.js';

/** What GET /guardrails/sessions/:sessionId/rules (the plugin's admin CLI) said. */
export type RulesState =
  | { kind: 'loading' }
  | { kind: 'ok'; data: SessionRulesDto }
  /** Any failure, never an empty list: `text` is the message with its fix. */
  | { kind: 'error'; text: string };

const malformed = (): RulesState => ({
  kind: 'error',
  text: 'The list of guardrail categories of this session came back in a shape the page cannot read. Reload the page; if it persists, update agent-manager and restart app-core.',
});

/** The state of one answer of the `rules` source. An answer without session id is the route's own failure served as data (`inlineErrors`): it carries `errorText` only. */
function stateOf(body: RulesSourceValue, sessionId: string): RulesState {
  if (!('sessionId' in body)) {
    return typeof body.errorText === 'string' && body.errorText !== '' ? { kind: 'error', text: body.errorText } : malformed();
  }
  // The source follows the session of the URL: right after the selection changes, the answer on hand is the previous session's, which is `loading` here.
  if (typeof body.sessionId === 'string' && body.sessionId.toLowerCase() !== sessionId.toLowerCase()) {
    return { kind: 'loading' };
  }
  if (typeof body.ok !== 'boolean' || !Array.isArray(body.categories)) {
    return malformed();
  }
  return body.ok ? { kind: 'ok', data: body } : { kind: 'error', text: body.errorText };
}

/**
 * The categories of the guardrails for the folder of the session: the page source `rules` (read at mount, when the session of the URL changes and when the panel asks
 * `refresh('rules')`; never on the 5 s tick, because each read starts the plugin's script). Nothing here requests.
 */
export function useSessionRules(sessionId: string): RulesState {
  const { rules } = useGuardrailsFeed();
  return useMemo(() => (rules === undefined ? { kind: 'loading' } : stateOf(rules, sessionId)), [rules, sessionId]);
}
