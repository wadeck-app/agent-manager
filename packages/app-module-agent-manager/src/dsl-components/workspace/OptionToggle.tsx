import { Switch, Text, VerticalStack } from '@wadeck-app/dsl-ui';

/** One on/off view option (a switch), with a one-line explanation under its label. */
export function OptionToggle({ checked, onToggle, label, hint }: { checked: boolean; onToggle: (checked: boolean) => void; label: string; hint: string }) {
  return (
    <VerticalStack gap="gap-0.5" padding="sm">
      <Switch size="sm" label={label} checked={checked} onChange={onToggle} />
      <Text text={hint} size="xs" tone="muted" />
    </VerticalStack>
  );
}
