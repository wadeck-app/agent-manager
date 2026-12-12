import { HOST_CHOICES } from '../logic/launchForm.js';
import type { OwnedHostKind } from '../shared.js';
import { Radio, Tooltip, VerticalStack, HorizontalStack, Icon, Text } from '@wadeck-app/dsl-ui';
import { TIP_FILL } from '../ui/tipWrap.js';

const HOST_ICON: Record<OwnedHostKind, string> = { 'stream-json': 'globe', hc: 'square-terminal', bg: 'server-cog' };

interface HostChoicesProps {
  hostKind: OwnedHostKind;
  disabled: boolean;
  onChange: (hostKind: OwnedHostKind) => void;
}

/** "How it runs": one radio card per host; the description of a host is its tooltip (hover or keyboard focus on the radio), no text under the title. */
export function HostChoices({ hostKind, disabled, onChange }: HostChoicesProps) {
  return (
    <VerticalStack gap="gap-2" ariaLabel="How it runs">
      <Text text="How it runs" size="sm" weight="medium" />
      <HorizontalStack gap="gap-2" wrap>
        {HOST_CHOICES.map((choice) => {
          const iconName = HOST_ICON[choice.id];
          const selected = hostKind === choice.id;
          return (
            <Tooltip key={choice.id} className={TIP_FILL} content={choice.description}>
              <label
                data-tip-fill=""
                className={`flex w-full cursor-pointer items-center gap-2 rounded border px-3 py-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${selected ? 'border-primary bg-primary-light' : 'border-border hover:bg-muted-bg'}`}
              >
                <Radio name="host" value={choice.id} checked={selected} onChange={() => onChange(choice.id)} disabled={disabled} />
                <HorizontalStack gap="gap-1.5" align="items-center">
                  <Icon name={iconName} size="sm" />
                  <Text text={choice.label} size="sm" weight="medium" />
                </HorizontalStack>
              </label>
            </Tooltip>
          );
        })}
      </HorizontalStack>
    </VerticalStack>
  );
}
