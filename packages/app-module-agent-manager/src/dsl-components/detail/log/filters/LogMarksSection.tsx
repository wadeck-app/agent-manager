import { Banner, ButtonAction, ColorPicker, HorizontalStack, Switch, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { MARK_COLORS, MARK_KINDS, MARK_LOOK, MARK_NAME } from '#dsl-components/logic/log/logMarkPrefs.js';
import { useLogMarkPrefs } from './useLogMarkPrefs.js';

const SWATCHES = MARK_COLORS.map((color) => ({ value: color, label: MARK_LOOK[color].label, color: MARK_LOOK[color].swatch }));

/**
 * The "Marks" section of the log popup: for each kind of mark of the scrollbar, whether it is drawn and its colour (the hues of the theme). Saved in this browser,
 * the scrollbar follows at once.
 */
export function LogMarksSection() {
  const feed = useLogMarkPrefs();
  return (
    <VerticalStack data-marks-section="" gap="gap-2">
      <Text text="Scrollbar marks" size="xs" weight="semibold" tone="muted" block />
      {MARK_KINDS.map((kind) => (
        <HorizontalStack key={kind} data-mark-row={kind} gap="gap-2" align="items-center" itemSizes={['flex', 'auto']}>
          <Switch size="sm" label={MARK_NAME[kind].plural} checked={feed.prefs[kind].show} onChange={(show) => feed.change(kind, { show })} />
          <ColorPicker
            radio
            hideLabel
            label={`Colour of ${MARK_NAME[kind].plural.toLowerCase()}`}
            value={feed.prefs[kind].color}
            options={SWATCHES}
            onChange={(picked) => {
              const color = MARK_COLORS.find((candidate) => candidate === picked);
              if (color !== undefined) {
                feed.change(kind, { color });
              }
            }}
          />
        </HorizontalStack>
      ))}
      <ButtonAction variant="secondary" size="sm" label="Reset marks" disabled={feed.isDefault} {...(feed.isDefault ? { disabledReason: 'The marks are at their defaults' } : {})} onClick={feed.reset} />
      {feed.problem === '' ? null : (
        <Banner variant="warning" announce="alert">
          {feed.problem}
        </Banner>
      )}
    </VerticalStack>
  );
}
