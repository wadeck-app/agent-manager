import { Globe, ServerCog, SquareTerminal } from 'lucide-react';
import { HOST_CHOICES } from '../logic/launchForm.js';
import type { OwnedHostKind } from '../shared.js';
import { Radio, Tooltip } from '@wadeck-app/dsl-ui';
import { TIP_FILL } from '../ui/tipWrap.js';

const HOST_ICON: Record<OwnedHostKind, typeof Globe> = { 'stream-json': Globe, hc: SquareTerminal, bg: ServerCog };

interface HostChoicesProps {
  hostKind: OwnedHostKind;
  disabled: boolean;
  onChange: (hostKind: OwnedHostKind) => void;
}

/** "How it runs": one radio card per host; the description of a host is its tooltip (hover or keyboard focus on the radio), no text under the title. */
export function HostChoices({ hostKind, disabled, onChange }: HostChoicesProps) {
  return (
    <fieldset className="flex flex-col gap-2" disabled={disabled}>
      <legend className="mb-1 text-sm font-medium text-content">How it runs</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {HOST_CHOICES.map((choice) => {
          const Icon = HOST_ICON[choice.id];
          const selected = hostKind === choice.id;
          return (
            <Tooltip key={choice.id} className={TIP_FILL} content={choice.description}>
              <label
                data-tip-fill=""
                className={`flex w-full cursor-pointer items-center gap-2 rounded border px-3 py-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary ${selected ? 'border-primary bg-primary-light' : 'border-border hover:bg-muted-bg'}`}
              >
                <Radio name="host" value={choice.id} checked={selected} onChange={() => onChange(choice.id)} />
                <span className="flex min-w-0 items-center gap-1.5 text-sm font-medium text-content">
                  <Icon aria-hidden="true" className="h-am-icon-sm w-am-icon-sm shrink-0" />
                  {choice.label}
                </span>
              </label>
            </Tooltip>
          );
        })}
      </div>
    </fieldset>
  );
}
