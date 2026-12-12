import { HOST_CHOICES } from '../logic/launchForm.js';
import type { OwnedHostKind } from '../shared.js';
import { Tooltip, VerticalStack, HorizontalStack, Icon, Text } from '@wadeck-app/dsl-ui';
import { StyledRadioCardFork } from '../../dsl-forks/StyledRadioCardFork.js';

const HOST_ICON: Record<OwnedHostKind, string> = { 'stream-json': 'globe', hc: 'square-terminal', bg: 'server-cog' };

interface HostChoicesProps {
  hostKind: OwnedHostKind;
  disabled: boolean;
  onChange: (hostKind: OwnedHostKind) => void;
}

/** "How it runs": one radio card per host; the description of a host is its tooltip (hover or keyboard focus on the radio), no text under the title. */
export function HostChoices({ hostKind, disabled, onChange }: HostChoicesProps) {
  const radioOptions = HOST_CHOICES.map((choice) => {
    const iconName = HOST_ICON[choice.id];
    return {
      value: choice.id,
      label: choice.label,
      description: choice.description,
      icon: iconName,
    };
  });

  return (
    <VerticalStack gap="gap-2" ariaLabel="How it runs">
      <Text text="How it runs" size="sm" weight="medium" />
      <HorizontalStack gap="gap-2" wrap>
        {radioOptions.map((option) => (
          <Tooltip key={option.value} content={option.description}>
            <StyledRadioCardFork
              name="host"
              value={option.value}
              checked={hostKind === option.value}
              onChange={() => onChange(option.value as OwnedHostKind)}
              disabled={disabled}
              icon={option.icon}
              label={option.label}
            />
          </Tooltip>
        ))}
      </HorizontalStack>
    </VerticalStack>
  );
}
