/**
 * The PIN class of every write route (app-core "sensitive routes": the host answers 401 elevation-required or 403 pin-not-set without an access token).
 * A route is "METHOD /path" as registered. The CSRF guard (T-08) stays on every non-GET route whatever its class.
 *
 * | Route                                   | Class         | Why                                              |
 * |-----------------------------------------|---------------|--------------------------------------------------|
 * | POST /owned/launch                      | sensitive     | starts an agent process                          |
 * | POST /owned/fork                        | sensitive     | starts an agent process on a copy of another session's history |
 * | POST /owned/:id/resume                  | sensitive     | starts an agent process                          |
 * | POST /owned/:id/switch                  | sensitive     | stops the process that hosts a session and starts it on another host (threat-model T-20) |
 * | POST /owned/:id/adopt                   | sensitive     | ends the herdr-core terminal of an EXTERNAL session and resumes it as a Web session, or resumes an ended one (threat-model T-26) |
 * | POST /owned/:id/adopt-kill              | sensitive     | ends a process by pid (and its children) in a terminal agent-manager does not own, after a typed confirmation and the procStart proof, then resumes the session as a Web session (threat-model T-27) |
 * | GET /owned/:id/adopt-check              | not sensitive (read) | where the process of an external session runs (pid, terminal address, folder, model, mode): the same facts the session list already shows; starts and stops nothing |
 * | POST /owned/:id/stop                    | sensitive     | kills a running session                          |
 * | POST /owned/:id/interrupt               | sensitive     | cancels the running turn                         |
 * | POST /owned/:id/forget                  | sensitive     | removes a record; for a bg session also runs `claude rm` on the supervisor (it can delete the worktree Claude Code made for it) |
 * | POST /owned/:id/permission-mode         | sensitive     | widens or narrows what the agent may do alone    |
 * | POST /owned/:id/permissions/:requestId  | sensitive     | allows or denies a tool call                     |
 * | POST /sessions/:sessionId/reply         | sensitive     | sends a message to an agent                      |
 * | POST /sessions/batch/reply              | sensitive     | sends ONE message to up to 20 agents: one PIN prompt for the batch, the same power as the single reply times N (threat-model T-21) |
 * | POST /sessions/:sessionId/hc-permission | sensitive     | types the answer of a permission dialog          |
 * | POST /daemon/start                      | not sensitive | spawns `node <cli bundle> start` (no input, singleton the user owns, one in flight; T-35) |
 * | POST /sessions/:sessionId/pin           | not sensitive | module-local preference                          |
 * | POST /sessions/:sessionId/seen          | not sensitive | module-local marker                              |
 * | POST /groups, /groups/order, /groups/:id, /groups/:id/delete, POST /sessions/:sessionId/group, POST /sessions/:sessionId/marks | not sensitive | custom groups, flag and unread marks: module-local organization of the view |
 * | PUT /sessions/:sessionId/reply/transport | not sensitive | preference; the message itself is gated          |
 * | PUT /reply/transport/default            | not sensitive | preference; the message itself is gated          |
 * | GET /folders/roots, /list, /search, /recent | not sensitive (read) | names of folders inside the browsable roots only, see below |
 * | GET /folders/check | not sensitive (read) | exists / is a folder, for any absolute local path: a yes or a no, no name (T-14 residual) |
 * | POST /guardrails/grants/:id/revoke      | sensitive     | removes a bypass of a session by running the plugin's own CLI (threat-model T-22) |
 * | POST /guardrails/sessions/:sessionId/grants | sensitive   | creates a bypass of a guardrail for a session by running the plugin's own CLI with the user's PIN token on its stdin (threat-model T-23) |
 * | POST /guardrails/batch/grants           | sensitive     | creates the same bypass for up to 20 sessions with ONE PIN token (threat-model T-24) |
 * | POST /guardrails/batch/revoke           | sensitive     | removes up to 60 bypasses of up to 20 sessions (threat-model T-24) |
 * | GET /guardrails/sessions/:sessionId/rules | not sensitive | read-only categories of the guardrails of the session's folder (decision, source, bypassable), through the plugin's CLI |
 * | GET /guardrails/sessions/:sessionId/grants | not sensitive | read-only list of the bypasses of one session, through the plugin's CLI (the same data GET /guardrails/overview gives from the files) |
 * | GET /guardrails/denials/commands        | sensitive     | the unmasked command text of blocked calls       |
 * | GET /guardrails/overview, /denials      | not sensitive | read-only, no command text (see threat-model T-13) |
 * | GET /sessions/older                     | not sensitive (read) | past sessions of the projects folder: title, first message, model, size, working folder; shows less than GET /sessions/:sessionId/log (threat-model T-38, draft) |
 * | GET /sessions/:sessionId/log/entry      | not sensitive (read) | the whole content of ONE entry the log shortened, from one transcript line, see below (T-25) |
 * | GET /sessions/:sessionId/log/image      | not sensitive (read) | ONE image of a user message from the inline base64 of one transcript line, never from a disk path, see below (T-36) |
 * | POST /remote/:peer/sessions/:sessionId/reply | sensitive | sends a message to an agent of ANOTHER machine through `machine run` (may wake the peer; threat-model T-37) |
 * | POST /remote/:peer/ask-for-set          | sensitive     | sends the allow manifest to a peer: asks its owner once, grants nothing (T-37) |
 * | POST /remote/:peer/wake                 | not sensitive | wakes a configured peer (`machine wake`, Wake-on-LAN): no input but the name of a configured peer, one click, CSRF-guarded (T-37) |
 *
 * Why the folder reads carry no PIN: a PIN dialog per click would make a folder tree unusable, and what they answer is bounded by construction, not by the PIN:
 * folder NAMES (never a file or a content) inside the roots of the user's choice (`launchRoots`) and the parents of the folders his sessions already run in;
 * a path outside them is refused before the disk is touched, links are resolved against the roots, UNC paths and `..` are refused (backend/foldersScope.ts).
 * Starting a session in the folder it finds stays PIN-protected (POST /owned/launch). Threat-model line: T-14.
 *
 * backend/routeClasses.test.ts fails when a non-GET route is in neither list, so a new write route must be classified here.
 */
export const SENSITIVE_ROUTES: readonly string[] = [
  'POST /owned/launch',
  'POST /owned/fork',
  'POST /owned/:id/resume',
  'POST /owned/:id/switch',
  'POST /owned/:id/adopt',
  'POST /owned/:id/adopt-kill',
  'POST /owned/:id/stop',
  'POST /owned/:id/interrupt',
  'POST /owned/:id/forget',
  'POST /owned/:id/permission-mode',
  'POST /owned/:id/permissions/:requestId',
  'POST /sessions/batch/reply',
  'POST /sessions/:sessionId/reply',
  'POST /sessions/:sessionId/hc-permission',
  // A typed message to a session of another machine (T-37): the same power as a local reply, over `machine run`; the peer name must be one of remote-peers.json and the session one of its last list.
  'POST /remote/:peer/sessions/:sessionId/reply',
  // Sends the allow manifest to a configured peer (T-37): asks its owner, grants nothing; a click only.
  'POST /remote/:peer/ask-for-set',
  // Removes a bypass: a guardrail is back for that session. Runs the plugin's admin CLI; the folder comes from the session, never from the caller (T-22).
  'POST /guardrails/grants/:id/revoke',
  // Creates a bypass: a guardrail is lifted for that session. The route reads the user's PIN access token from the Authorization header and hands it to the plugin's CLI (stdin only); session and folder come from the URL and the registry, never the body (T-23).
  'POST /guardrails/sessions/:sessionId/grants',
  // The same grant for up to 20 sessions: one PIN prompt, one token, handed to the plugin's CLI once per session (stdin only). Cap, per-session folder and rules, no retry, requestId replay, one audit line per session (T-24).
  'POST /guardrails/batch/grants',
  // Removes up to 60 bypasses of up to 20 sessions, each proven to be its session's by the plugin's list (T-24).
  'POST /guardrails/batch/revoke',
  // A GET, and the one read route behind the PIN: a blocked command is a risky one by nature and the journal keeps 500 unmasked characters of it. GET /guardrails/denials is the same list without them (threat-model T-13).
  'GET /guardrails/denials/commands',
];

export const NOT_SENSITIVE_ROUTES: readonly string[] = [
  // The custom groups only organize the user's view: names and session ids in the module state file (threat-model T-16). The CSRF guard still applies.
  'POST /groups',
  'POST /groups/order',
  'POST /groups/:id',
  'POST /groups/:id/delete',
  // Starts the daemon (a process spawn) with a fixed command line from <config dir>/cli-bundle.json: no input, a singleton the user already owns, one start in flight (threat-model T-35). The CSRF guard still applies.
  'POST /daemon/start',
  // Wake-on-LAN of a peer the user configured (T-37): no body, no data, nothing sent to a session. The CSRF guard still applies.
  'POST /remote/:peer/wake',
  'POST /sessions/:sessionId/group',
  'POST /sessions/:sessionId/pin',
  'POST /sessions/:sessionId/seen',
  'POST /sessions/:sessionId/marks',
  'PUT /sessions/:sessionId/reply/transport',
  'PUT /reply/transport/default',
];

/** True when the request ("POST", "/owned/abc/stop", path without query) is one of SENSITIVE_ROUTES: the UI sends it through the app-core shell fetcher (PIN dialog). */
export function isSensitiveRequest(method: string, path: string): boolean {
  const pathOnly = path.split('?')[0] ?? '';
  const segments = pathOnly.split('/').filter(Boolean);
  return SENSITIVE_ROUTES.some((route) => {
    const [routeMethod = '', routePath = ''] = route.split(' ');
    const wanted = routePath.split('/').filter(Boolean);
    return routeMethod === method.toUpperCase() && wanted.length === segments.length && wanted.every((part, i) => part.startsWith(':') || part === segments[i]);
  });
}

/** The GET routes that answer with data from the disk beyond the module's own state, and are deliberately without a PIN (see the table above). */
export const NOT_SENSITIVE_READ_ROUTES: readonly string[] = ['GET /folders/roots', 'GET /folders/list', 'GET /folders/check', 'GET /folders/search', 'GET /folders/recent'];

/**
 * GET /sessions/:sessionId/hc-permission answers the text of the permission dialog a terminal shows (the command or change to approve, up to 20000 characters),
 * and is deliberately without a PIN: it is polled every 2 s while a session waits, and a PIN dialog per poll is unusable. The same text is already readable by
 * any process of the same user in the transcript of the session (the tool call is written there). What it does NOT give is the power to answer: that is
 * POST /sessions/:sessionId/hc-permission, PIN-sensitive (SENSITIVE_ROUTES). Threat-model line: T-15.
 */
export const NOT_SENSITIVE_APPROVAL_READ_ROUTES: readonly string[] = ['GET /sessions/:sessionId/hc-permission'];

/**
 * GET /sessions/:sessionId/log/entry answers the whole content of ONE entry the log shortened (a text up to 20000 characters, a tool input up to 8192, a tool
 * result up to 100000), read at its byte offset in the transcript of the session, and is deliberately without a PIN: it is the click "Shortened: show the full
 * text" on a row of the log, and a PIN dialog per click would make the log unusable. GET /sessions/:sessionId/log answers the same entries, shortened and
 * without a PIN, and the transcript file is readable by any process of the same user; the route adds the rest of ONE line per request (at most about 1 MiB,
 * never a scan), only from the transcript of a session of the registry (the id is checked, the path comes from the registry, never from the caller). It
 * writes nothing. Threat-model line: T-25.
 */
export const NOT_SENSITIVE_ENTRY_READ_ROUTES: readonly string[] = ['GET /sessions/:sessionId/log/entry'];

/**
 * GET /sessions/:sessionId/log/image answers ONE image of a user message, as the inline base64 the transcript line holds, and is deliberately without a PIN: the
 * thumbnails of a message load when it is drawn (a PIN dialog per image makes the log unusable), the bytes are already in the transcript any process of the same
 * user can read, and the route adds nothing the log does not already show except the decoded picture. It reads ONE line at a byte offset of the transcript of a session
 * of the registry; it never reads a path of the disk (the `[Image: source: <path>]` text the transcript may hold is returned as display text only, never opened), so
 * there is no path to forge or to traverse. Only png, jpeg, gif and webp whose first bytes match, up to 8 MiB. It writes nothing. Threat-model line: T-36.
 */
export const NOT_SENSITIVE_IMAGE_READ_ROUTES: readonly string[] = ['GET /sessions/:sessionId/log/image'];

/**
 * GET /sessions/older?days= lists past sessions (title, first message of at most 140 characters, model, size, working folder) read from the first 64 KiB and the
 * last 256 KiB of each transcript of the last 30 days at most, and is deliberately without a PIN: it is the list the user opens to pick a session to resume. It shows
 * LESS than GET /sessions/:sessionId/log, which answers the whole conversation without a PIN, and the files are readable by any process of the same user. It never
 * returns assistant text, tool data or a path of a transcript; the folder it reads comes from the environment, never from the request. Resuming stays PIN-protected
 * (POST /owned/launch). Threat-model line: T-38 (draft).
 */
export const NOT_SENSITIVE_OLDER_READ_ROUTES: readonly string[] = ['GET /sessions/older'];
