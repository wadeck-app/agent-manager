import { useCallback, useMemo } from 'react';
import { useGuardrailsFeed, type GrantsSourceValue } from '../GuardrailsFeedContext.js';
import { permissionsOf, type AgentRow, type GuardrailsOverviewDto, type PermissionsView, type SessionGrantsDto } from '#dsl-components/detail/deps.js';

/** What GET /guardrails/sessions/:sessionId/grants (the plugin's admin CLI) said, kept apart from the files because it does not fail the same way. */
export type CliGrantsState =
  | { kind: 'loading' }
  | { kind: 'ok'; data: SessionGrantsDto }
  /** The admin CLI is not installed (code not-installed): the panel reads the files and says so. `text` is the message with its fix. */
  | { kind: 'missing'; text: string }
  /** Any other failure: shown as an error, never as an empty list and never replaced by the files. */
  | { kind: 'error'; text: string; cwd: string; cwdNote: string };

const malformed = (): CliGrantsState => ({
  kind: 'error',
  text: 'The list of bypasses of this session came back in a shape the page cannot read. Reload the page; if it persists, update agent-manager and restart app-core.',
  cwd: '',
  cwdNote: '',
});

/** The state of one answer of the `grants` source. An answer without session id is the route's own failure served as data (`inlineErrors`): it carries `errorText` only. */
function cliStateOf(body: GrantsSourceValue): CliGrantsState {
  if (!('sessionId' in body)) {
    return typeof body.errorText === 'string' && body.errorText !== '' ? { kind: 'error', text: body.errorText, cwd: '', cwdNote: '' } : malformed();
  }
  if (typeof body.ok !== 'boolean' || !Array.isArray(body.grants)) {
    return malformed();
  }
  if (body.ok) {
    return { kind: 'ok', data: body };
  }
  return body.code === 'not-installed' ? { kind: 'missing', text: body.errorText } : { kind: 'error', text: body.errorText, cwd: body.cwd, cwdNote: body.cwdNote };
}

export interface SessionGrantsFeed {
  /** The bypasses of THIS session from the plugin's admin CLI (the only source that can revoke). */
  cli: CliGrantsState;
  /** The last good answer, kept while a refresh runs or fails. */
  overview: GuardrailsOverviewDto | undefined;
  view: PermissionsView | undefined;
  /** Why the last request failed ("message. hint"), empty when it worked. */
  error: string;
  loading: boolean;
  reload: () => void;
}

/**
 * The number the rail says ("Permissions: N active bypasses"): the bypasses the tab lists. With the admin CLI answering, this session's own are the CLI's (the files overview
 * can miss them: it reads the plugin files and may fail on some, AGENT-98); the other sessions of the project come from the files. Never a 0 that nothing proves: with
 * no CLI answer and unreadable files, or no source yet, there is no number (the label is the plain "Permissions").
 */
export function activeBypassesOf(feed: Pick<SessionGrantsFeed, 'cli' | 'view' | 'overview'>): number | undefined {
  const { cli, view, overview } = feed;
  if (cli.kind === 'ok') {
    return cli.data.grants.length + (view?.project.length ?? 0);
  }
  if (view === undefined) {
    return undefined;
  }
  const filesIncomplete = overview !== undefined && overview.problems.length > 0;
  return view.active === 0 && (filesIncomplete || cli.kind !== 'missing') ? undefined : view.active;
}

/** The overview and this session's CLI grants, the page sources `guardrails` and `grants` (read-only, no PIN, polled by the view): nothing here requests. `reload` re-runs both now. */
export function useSessionGrants(session: Pick<AgentRow, 'sessionId' | 'cwd'>): SessionGrantsFeed {
  const feed = useGuardrailsFeed();
  const { refresh, grants } = feed;
  const { sessionId, cwd } = session;
  const reload = useCallback(() => {
    refresh('guardrails');
    refresh('grants');
  }, [refresh]);
  // The source answers for the session of the URL: right after the selection changes the answer on hand is the previous session's, which is `loading` here, never another session's bypasses.
  const cli = useMemo<CliGrantsState>(() => {
    if (grants === undefined) {
      return { kind: 'loading' };
    }
    const own = !('sessionId' in grants) || (typeof grants.sessionId === 'string' && grants.sessionId.toLowerCase() === sessionId.toLowerCase());
    return own ? cliStateOf(grants) : { kind: 'loading' };
  }, [grants, sessionId]);
  // An answer of another shape (an old module, a proxy page) is said, never read as "no bypass".
  const malformedOverview = feed.overview !== undefined && !(Array.isArray(feed.overview.grants) && Array.isArray(feed.overview.sessions));
  const overview = malformedOverview ? undefined : feed.overview;
  const error = malformedOverview ? 'The overview of the guardrails came back in a shape the page cannot read. Reload the page; if it persists, update agent-manager and restart app-core.' : feed.error;
  const view = useMemo(() => (overview === undefined ? undefined : permissionsOf(overview, sessionId, cwd)), [overview, sessionId, cwd]);
  return { overview, error, loading: feed.loading, cli, view, reload };
}
