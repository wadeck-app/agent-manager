import type { ScenarioHandler, ScenarioRequest } from '@wadeck-app/app-core-sdk/scenarios';
import type { RemotePeersOk, RemoteReplyOk } from '../commons/remote.js';
import { REMOTE_API, REMOTE_SHOP, remoteList, remotePeer, remoteRow } from '../commons/situations/remote.js';

/*
 * Mock backend of the agents of the other machines (AGENT-87, T-37). Nothing here talks to a machine: every state of a peer that is hard to reach in the real app
 * (asleep, a stale list, not allowed, a send that fails and is retried) is HELD by a mock route, so it can be looked at as long as needed.
 */

const BASE = '/api/modules/agent-manager';
const MINUTE = 60_000;

export type RemoteVariant = 'asleep' | 'stale' | 'not-allowed' | 'send-fail' | 'other-states' | 'unconfigured' | 'in-lists';

/** The body of a refusal as the routes write it: the nested error and the top-level "message. hint" the shell fetcher throws. */
function refusal(status: number, code: string, message: string, hint: string): { status: number; body: unknown } {
  return { status, body: { ok: false, error: { code, message, hint }, message: `${message}. ${hint}` } };
}

const shop = (peer: string, patch = {}) => remoteRow(peer, REMOTE_SHOP, 'shop', { state: 'needs-you', status: 'waiting', waitingFor: 'permission prompt', ...patch });
const api = (peer: string, patch = {}) => remoteRow(peer, REMOTE_API, 'api', patch);

function peersOf(variant: RemoteVariant): RemotePeersOk {
  switch (variant) {
    case 'asleep':
      return remoteList([
        remotePeer('mac-m2', 'offline', [shop('mac-m2', { stale: true }), api('mac-m2', { stale: true })], { ageMs: 38 * MINUTE }),
        remotePeer('thinkcentre', 'ok', [api('thinkcentre')]),
      ]);
    case 'stale':
      return remoteList([
        remotePeer('mac-m2', 'error', [shop('mac-m2', { stale: true }), api('mac-m2', { stale: true })], {
          chip: { kind: 'error', text: 'no answer in time, last answer 9 min ago' },
          ageMs: 9 * MINUTE,
          failure: { code: 'timeout', message: 'mac-m2 did not answer in time', hint: 'retry; if it repeats, run: machine ping mac-m2' },
        }),
      ]);
    case 'not-allowed':
      return remoteList([remotePeer('mac-m2', 'not-allowed', [])]);
    case 'send-fail':
      return remoteList([remotePeer('thinkcentre', 'ok', [shop('thinkcentre'), api('thinkcentre')])]);
    case 'other-states':
      return remoteList([
        remotePeer('checking-box', 'checking', []),
        remotePeer('old-box', 'old-version', [], { failure: { code: 'old-version', message: 'old-box runs an older agent-manager that cannot do this', hint: 'on old-box, run: agent-manager cli update' } }),
        remotePeer('broken-box', 'error', []),
        remotePeer('thinkcentre', 'ok', [api('thinkcentre', { state: 'ended', status: 'idle', alive: false, livenessProved: false })]),
      ]);
    // AGENT-92: remote agents inside the Tree / Groups / Inbox lists: one machine online with every state a list shows, one that stopped answering (its last answer kept).
    case 'in-lists':
      return remoteList([
        remotePeer('thinkcentre', 'ok', [
          shop('thinkcentre', { statusUpdatedAt: Date.now() - 4 * MINUTE }),
          api('thinkcentre', { state: 'working', status: 'busy', statusUpdatedAt: Date.now() - 12 * MINUTE }),
          remoteRow('thinkcentre', 'dddddddd-1111-4222-8333-444444444444', 'docs', { state: 'done', status: 'idle', statusUpdatedAt: Date.now() - 30 * MINUTE }),
        ]),
        remotePeer('mac-m2', 'offline', [remoteRow('mac-m2', 'eeeeeeee-1111-4222-8333-444444444444', 'billing', { stale: true, state: 'working', status: 'busy' })], { ageMs: 9 * MINUTE }),
      ]);
    case 'unconfigured':
      return remoteList([], { configured: false, hint: "No other machine is configured. Create C:/Users/you/.config/agent-manager/remote-peers.json as { \"peers\": [\"mac-m2\", \"thinkcentre\"] } (names from 'machine list')." });
  }
}

export function remoteHandlers(variant: RemoteVariant): Record<string, ScenarioHandler> {
  const failedOnce = new Set<string>();
  return {
    [`GET ${BASE}/remote/peers`]: () => ({ body: peersOf(variant) }),
    // Wake: the machine never answers in the "asleep" scenario, so the state and its fix stay on screen.
    [`POST ${BASE}/remote/:peer/wake`]: ({ params }: ScenarioRequest) => ({
      delayMs: 900,
      ...refusal(502, 'remote-unreachable', `${params['peer'] ?? 'peer'} did not answer after the wake`, `${params['peer'] ?? 'peer'} did not wake: check that it is plugged in, then run: machine wake-info ${params['peer'] ?? 'peer'}`),
    }),
    // Ask for the set: the peer answered, its owner has not approved: the chip stays "not allowed".
    [`POST ${BASE}/remote/:peer/ask-for-set`]: ({ params }: ScenarioRequest) => ({
      delayMs: 700,
      body: { ok: true, peer: params['peer'] ?? '', summary: 'set 1a2b3c4d5e6f: waiting', text: `The request was sent to ${params['peer'] ?? 'peer'}. Its owner must approve it; until then ${params['peer'] ?? 'peer'} stays 'not allowed yet'.` },
    }),
    // A reply: "[fail]" in the text always fails, "[flaky]" fails once per message id (Retry sends the same id and goes through); anything else is sent.
    [`POST ${BASE}/remote/:peer/sessions/:sessionId/reply`]: ({ params, body }: ScenarioRequest) => {
      const peer = params['peer'] ?? '';
      const { text = '', messageId = '' } = (body ?? {}) as { text?: string; messageId?: string };
      const fails = text.includes('[fail]') || (text.includes('[flaky]') && !failedOnce.has(messageId));
      if (fails) {
        failedOnce.add(messageId);
        return { delayMs: 800, ...refusal(502, 'remote-unreachable', `${peer} cannot be reached (offline or asleep)`, `use the Wake button, or start ${peer} by hand`) };
      }
      const ok: RemoteReplyOk = {
        ok: true,
        peer,
        sessionId: params['sessionId'] ?? '',
        messageId,
        state: 'sent',
        transportId: 'socket',
        duplicate: failedOnce.has(messageId),
        text: `${failedOnce.has(messageId) ? 'Already sent to' : 'Sent to'} ${peer} through socket. Delivery is not confirmed from here: the next list shows the agent's state.`,
      };
      return { delayMs: 500, body: ok };
    },
  };
}
