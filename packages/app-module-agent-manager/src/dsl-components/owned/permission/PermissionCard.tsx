import { useEffect, useState } from 'react';
import { failureText, runAction } from '#dsl-components/data/http.js';
import { useFeedActions } from '#dsl-components/detail/permissions/GuardrailsFeedContext.js';
import type { AgentRow } from '#dsl-components/data/types.js';
import { isLiveWeb } from '#dsl-components/logic/owned.js';
import type { OwnedDecisionResponse, OwnedPermissionDto } from '#dsl-components/shared.js';
import { Banner, HorizontalStack, Icon, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { PermissionRequest } from './PermissionRequest.js';
import { usePermissions } from './usePermissions.js';

/** How long the answer of the last decision stays on screen. */
export const FEEDBACK_MS = 6000;

/**
 * The permission requests of a Web session (stream-json), above the reply box. The first one (the oldest) is answered in full; the others wait behind it as
 * one line each. Allow is once, Deny carries an optional reason. No key answers a request: both buttons need a click, and neither takes the focus by itself.
 * Renders nothing when no request waits and the daemon answered; a daemon that cannot be asked is said.
 */
export function PermissionCard({ session }: { session: AgentRow }) {
  const enabled = isLiveWeb(session);
  const actions = useFeedActions();
  const fast = session.ownedState === 'requires_action' || session.pendingPermissions > 0;
  const { permissions, error: pollError, refresh } = usePermissions(session.sessionId, enabled, fast);
  const [answered, setAnswered] = useState<ReadonlySet<string>>(new Set());
  const [inFlight, setInFlight] = useState<'allow' | 'deny' | undefined>(undefined);
  const [failure, setFailure] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (feedback === '') {
      return;
    }
    const timer = setTimeout(() => setFeedback(''), FEEDBACK_MS);
    return () => clearTimeout(timer);
  }, [feedback]);

  const waiting = permissions.filter((permission) => !answered.has(permission.requestId));
  const current = waiting[0];

  const decide = async (request: OwnedPermissionDto, decision: 'allow' | 'deny', message: string): Promise<void> => {
    setInFlight(decision);
    setFailure('');
    setFeedback('');
    const text = message.trim();
    const body = decision === 'deny' && text !== '' ? { decision, message: text } : { decision };
    const result = await runAction<OwnedDecisionResponse>(() => actions.decideOwnedPermission({ id: session.sessionId, requestId: request.requestId, ...body }));
    setInFlight(undefined);
    const title = request.displayName ?? request.toolName;
    if (!result.ok || !result.value.ok) {
      // The request may be answered already (another page, the end of the session): the list is read again, so the card shows what is true now.
      setFailure(`The ${title} request was not ${decision === 'allow' ? 'allowed' : 'denied'}. ${result.ok ? failureText(result.value, 200) : result.text}`);
      refresh();
      return;
    }
    setAnswered((previous) => new Set(previous).add(request.requestId));
    setFeedback(decision === 'allow' ? `Allowed ${title} once. The agent continues.` : `Denied ${title}. The agent was told${text === '' ? ' it was denied' : `: ${text}`}.`);
    refresh();
  };

  if (!enabled) {
    return null;
  }
  if (current === undefined && pollError === '' && failure === '' && feedback === '') {
    return null;
  }
  return (
    <VerticalStack as="section" role="region" ariaLabel="Permission requests" gap="gap-1.5" padding="md" data-permission-card="">
      {pollError !== '' ? <Banner variant="danger">{`The permission requests of this session could not be read, so a request may be waiting that you cannot see. ${pollError}`}</Banner> : null}
      {failure !== '' ? <Banner variant="danger">{failure}</Banner> : null}
      {feedback !== '' ? (
        <HorizontalStack gap="gap-1.5" align="items-center" role="status">
          <Icon name="check" tone="success" size="sm" />
          <Text text={feedback} size="sm" />
        </HorizontalStack>
      ) : null}
      {current !== undefined ? <PermissionRequest key={current.requestId} request={current} total={waiting.length} inFlight={inFlight} onDecide={(request, decision, message) => void decide(request, decision, message)} /> : null}
      {waiting.length > 1 ? (
        <VerticalStack as="ul" gap="gap-0.5" ariaLabel="Requests waiting behind this one">
          {waiting.slice(1).map((request) => (
            <VerticalStack key={request.requestId} as="li" data-permission-queued={request.requestId}>
              <Text text={`Next: ${request.displayName ?? request.toolName}${request.description !== undefined && request.description !== '' ? `, ${request.description}` : ''}`} size="sm" tone="muted" truncate={true} />
            </VerticalStack>
          ))}
        </VerticalStack>
      ) : null}
    </VerticalStack>
  );
}
