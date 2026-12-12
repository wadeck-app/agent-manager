import { Banner, ButtonAction, HorizontalStack, Icon, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import type { HcPermissionPromptDto } from '../shared.js';
import { Chip } from '../ui/Chip.js';
import { PermissionInput } from './PermissionInput.js';

/** The dialog the terminal shows: what it asks, the command in full (folded when large), the warning that a click types a key, and the two buttons. */
export function HcPermissionPrompt({ prompt, inFlight, onDecide }: { prompt: HcPermissionPromptDto; inFlight: 'allow' | 'deny' | undefined; onDecide: (decision: 'allow' | 'deny') => void }) {
  const title = prompt.tool === undefined ? prompt.header : `${prompt.tool}: ${prompt.header}`;
  return (
    <VerticalStack data-hc-permission={prompt.promptId} gap="gap-3">
      {/* Title row with icon and terminal badge */}
      <HorizontalStack wrap gap="gap-2" align="items-start">
        <Icon name="shield-alert" label="Permission request" size="md" />
        <Text text={`Permission request: ${title}`} weight="semibold" />
        <Chip variant="neutral">{`terminal ${prompt.terminal}`}</Chip>
      </HorizontalStack>

      {/* The middle section scrolls when the card is taller than its slot; the title above and the question and buttons below stay in view. The command comes first, the warning after it. */}
      <VerticalStack data-hc-permission-scroll="" gap="gap-2" fill>
        {prompt.description !== '' ? <Text text={prompt.description} size="sm" /> : null}
        {prompt.body !== '' ? <PermissionInput label={prompt.header} text={prompt.body} /> : <Text text="The dialog shows no command or change." size="sm" tone="muted" />}

        {/* Text the terminal prints between the command and the question (a hook reason): shown whole, apart from the command. */}
        {prompt.notice !== '' ? (
          <VerticalStack data-hc-notice="" gap="gap-1">
            <Text text="Shown by the terminal below the command:" size="xs" tone="muted" />
            <PermissionInput label={prompt.header} text={prompt.notice} />
          </VerticalStack>
        ) : null}

        <Text text={`The terminal asks: ${prompt.question}`} size="xs" tone="muted" />

        {/* The warning of the header: what a click does is a key typed into a real terminal. */}
        <div data-hc-warning="">
          <Banner variant="warning">
            <HorizontalStack gap="gap-2" align="items-start">
              <Icon name="keyboard" label="Keyboard input" size="sm" />
              <Text text="This answers the dialog in the terminal by typing the key there: " size="sm">
                <Text text="Allow once" weight="semibold" />
                <Text text=" types Enter (option 1, Yes), " />
                <Text text="Deny" weight="semibold" />
                <Text text={' types Esc (cancel). The terminal is not checked again after the key, only before it. "Always allow" is never selected from this page.'} />
              </Text>
            </HorizontalStack>
          </Banner>
        </div>
      </VerticalStack>

      {/* Action buttons */}
      <HorizontalStack wrap justify="justify-end" gap="gap-2">
        <ButtonAction variant="danger-outline" loading={inFlight === 'deny'} disabled={inFlight !== undefined} onClick={() => onDecide('deny')} icon="x" label="Deny" />
        <ButtonAction variant="primary" loading={inFlight === 'allow'} disabled={inFlight !== undefined} onClick={() => onDecide('allow')} icon="check" label="Allow once" />
      </HorizontalStack>
    </VerticalStack>
  );
}
