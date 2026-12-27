import { ButtonLink, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { PAGE_BASE } from '@/dsl-components/data/http.js';

/** A session of the plugin's files: its name and a link to the Agents page when the registry knows it, else the id (full when known, else the 8 characters). */
export function SessionCell({ sessionId, name }: { sessionId: string; name: string }) {
  const shortId = sessionId.slice(0, 8);
  if (name === '') {
    return (
      <Tooltip content={`${sessionId}: not in the session registry (ended or never listed)`}>
        <Text text={sessionId.length > 8 ? shortId : sessionId} mono />
      </Tooltip>
    );
  }
  return (
    <VerticalStack gap="gap-0" align="items-start">
      <Tooltip content={`Open ${name} in the Agents page`}>
        <ButtonLink variant="link" to={`${PAGE_BASE}/agents?session=${encodeURIComponent(sessionId)}`} label={name} />
      </Tooltip>
      <Tooltip content={sessionId}>
        <Text text={shortId} mono size="xs" tone="muted" />
      </Tooltip>
    </VerticalStack>
  );
}
