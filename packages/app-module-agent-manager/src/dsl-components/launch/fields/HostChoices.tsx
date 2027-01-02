import { HOST_CHOICES } from '#dsl-components/logic/forms/launchForm.js';
import type { OwnedHostKind } from '#dsl-components/shared.js';
import { RadioGroup } from '@wadeck-app/dsl-ui';

const HOST_ICON: Record<OwnedHostKind, string> = { 'stream-json': 'globe', hc: 'square-terminal', bg: 'server-cog' };

interface HostChoicesProps {
  hostKind: OwnedHostKind;
  disabled: boolean;
  onChange: (hostKind: OwnedHostKind) => void;
}

/** "How it runs": one radio per host, side by side; the description of a host is its tooltip (hover or keyboard focus on the radio), no text under the title. */
export function HostChoices({ hostKind, disabled, onChange }: HostChoicesProps) {
  const options = HOST_CHOICES.map((choice) => ({ value: choice.id, label: choice.label, tooltip: choice.description, icon: HOST_ICON[choice.id], disabled }));
  return <RadioGroup label="How it runs" orientation="horizontal" value={hostKind} onChange={(value) => onChange(value as OwnedHostKind)} options={options} />;
}
