import { Badge, CompactSelect, HorizontalStack, Text } from '@wadeck-app/dsl-ui';
import { PERMISSION_MODE_OPTIONS, isRiskyMode } from '#dsl-components/logic/forms/launchForm.js';

interface OwnedModeSelectProps {
  /** The permission mode the daemon reports ('' while unknown). */
  mode: string;
  disabled: boolean;
  /** YOLO is never one click: the page confirms what it lifts before anything is sent. */
  onRisky: () => void;
  onPick: (mode: string) => void;
}

/** The permission mode of a live Web session: a compact select, with the red YOLO marker while the mode lifts the guardrails. */
export function OwnedModeSelect({ mode, disabled, onRisky, onPick }: OwnedModeSelectProps) {
  const modeOptions = PERMISSION_MODE_OPTIONS.filter((option) => option.value !== '');
  const unknownMode = mode !== '' && !modeOptions.some((option) => option.value === mode);
  return (
    <HorizontalStack gap="gap-1.5" align="items-center">
      <Text text="Mode" tone="muted" size="sm" />
      <CompactSelect
        ariaLabel="Permission mode"
        size="sm"
        value={mode}
        disabled={disabled}
        onChange={(next) => (isRiskyMode(next) ? onRisky() : onPick(next))}
        options={[
          ...(mode === '' ? [{ value: '', label: '(not reported)' }] : []),
          ...(unknownMode ? [{ value: mode, label: mode }] : []),
          ...modeOptions.map((option) => ({ value: option.value, label: option.label })),
        ]}
      />
      {isRiskyMode(mode) ? (
        <Badge label="YOLO" variant="danger" size="xs" data={{ 'yolo-active': '' }} />
      ) : null}
    </HorizontalStack>
  );
}
