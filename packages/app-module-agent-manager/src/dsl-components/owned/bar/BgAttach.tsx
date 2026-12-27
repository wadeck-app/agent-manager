import { Banner, CodeBlock, Collapsible, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { BgLimits } from './BgLimits.js';

export interface BgAttachProps {
  /** `claude attach <id>`, as the daemon gives it. Undefined while the daemon record is not read yet: the panel then says so. */
  command: string | undefined;
  /** What the session waits on (`permission prompt`, ...), when it waits. */
  waitingFor: string | undefined;
  /** The permission mode the session was launched with (read only here), for the explanation of what is not available. */
  permissionMode?: string | undefined;
  /** A narrow screen: the explanations open under a Details toggle (open at once while the session waits). */
  compact?: boolean;
}

/**
 * The way into a background session that needs a terminal: the exact command, a Copy button, and (when the session waits) what it waits on. A permission prompt of a
 * background session cannot be answered from this page (documented: only `claude attach`), so this panel is the answer to "what do I do now". A clipboard that is
 * not available is said by the Copy button, never ignored. On a narrow screen (`compact`) the explanations sit behind a Details toggle (open at once while the session waits).
 */
export function BgAttach({ command, waitingFor, permissionMode, compact = false }: BgAttachProps) {
  const heading = waitingFor === undefined ? 'Open it in a terminal' : `Answer in a terminal: this session waits on a ${waitingFor}`;
  const commandView =
    command === undefined ? <Text text={compact ? 'The attach command is not known yet.' : 'The attach command is not known yet: the daemon record is still being read.'} tone="muted" size="xs" /> : <CodeBlock text={command} wrap ariaLabel="Attach command" />;
  const waitNote = waitingFor === undefined ? null : <Text text="A background session cannot be answered from this page: attach to it, answer there, then detach." size="xs" />;
  const body = compact ? (
    <VerticalStack gap="gap-1">
      {waitingFor === undefined ? <Text text="In a terminal:" tone="muted" size="xs" /> : null}
      {commandView}
      <Collapsible title="Details" defaultOpen={waitingFor !== undefined}>
        <VerticalStack gap="gap-1">
          <Text text={heading} weight="medium" />
          {waitNote}
          <BgLimits permissionMode={permissionMode} asList />
        </VerticalStack>
      </Collapsible>
    </VerticalStack>
  ) : (
    <VerticalStack gap="gap-1">
      <Text text={heading} weight="medium" />
      {waitNote}
      {commandView}
    </VerticalStack>
  );
  return waitingFor === undefined ? body : <Banner variant="warning">{body}</Banner>;
}
