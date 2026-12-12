import { DENSITY_LABEL, DENSITY_SETTINGS, dismissDensityProblem, setDensity, useDensity, useDensityProblem, useDensitySetting, type DensitySetting } from './density.js';
import type { Density } from '@/commons/densityScale.js';
import { autoHint, densityHint } from './densityScale.js';
import { IconButton, RadioGroup, Text, HorizontalStack } from '@wadeck-app/dsl-ui';

/** The selector of the checked choice: where the focus goes when a popup that holds the choices opens. */
export const CHECKED_RADIO = '[role="radio"][aria-checked="true"]';

/** The label of a choice: `auto` says what it currently picks. */
function choiceLabel(value: DensitySetting, resolved: Density): string {
  return value === 'auto' ? `Auto (currently ${DENSITY_LABEL[resolved]})` : DENSITY_LABEL[value];
}

/**
 * The choices of the text size: the note about the saved setting (when there is one), then a radio group (arrows move, Enter or Space picks). Shared by the
 * popover of DensityControl and by the overflow menu of a narrow screen (MoreMenu).
 */
export function DensityChoices() {
  const setting = useDensitySetting();
  const resolved = useDensity();
  const problem = useDensityProblem();

  const radioOptions = DENSITY_SETTINGS.map((value) => ({
    value,
    label: choiceLabel(value, resolved),
    description: value === 'auto' ? autoHint() : densityHint(value),
  }));

  return (
    <>
      {problem !== '' ? (
        <HorizontalStack gap="gap-1.5" align="items-start" padding="sm" itemSizes={['flex', 'auto']}>
          <Text text={problem} tone="warning" size="xs" block live="assertive" />
          <IconButton size="icon-xs" aria-label="Dismiss the note about the text size" onClick={dismissDensityProblem} icon="x" />
        </HorizontalStack>
      ) : null}
      <RadioGroup options={radioOptions} value={setting} onChange={(value) => {
          const next = DENSITY_SETTINGS.find((setting) => setting === value);
          if (next === undefined) {
            throw new Error(`DensityChoices: RadioGroup returned "${value}", not one of ${DENSITY_SETTINGS.join(', ')}`);
          }
          setDensity(next);
        }} label="Text size" hideLabel orientation="vertical" />
    </>
  );
}
