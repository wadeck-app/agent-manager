import { ButtonAction, ColorPicker, HorizontalStack, RadioGroup, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import React from 'react';
import { useRowLookControl } from '#dsl-components/lists/row/RowLookContext.js';
import { ACTIVE_BACKGROUND_LABEL, DEFAULT_ROW_LOOK, HUE_LABEL } from '#dsl-components/logic/list/rowLook.js';
import { ACTIVE_BACKGROUNDS, HIGHLIGHT_COLORS, STATE_HUES, hueSolid, type HighlightColor, type RowLook, type StateTint } from '#commons/rowLookVars.js';
import { POPUP_SECTION } from '#dsl-components/ui/popupSurface.js';
import { OptionToggle } from './OptionToggle.js';

const TINT_OPTIONS: readonly StateTint[] = ['off', ...STATE_HUES];

/**
 * The "Rows" section of the list menu: how the state of a row looks, in every layout (logic/list/rowLook.ts). The list is the live preview: each control changes it at
 * once, and the choice is saved in this browser. The colors are the theme's hues (readable in light and dark); the crossed circle turns a background off (the flag icon
 * and the state light stay).
 */
export function RowLookSection() {
  const { look, setLook } = useRowLookControl();
  const patch = (change: Partial<RowLook>): void => setLook({ ...look, ...change });
  const tintNameOf = (option: StateTint): string => (option === 'off' ? 'No background' : HUE_LABEL[option]);
  const tintColorOf = (option: StateTint): string | undefined => (option === 'off' ? undefined : hueSolid(option));
  const highlightNameOf = (option: HighlightColor): string => HUE_LABEL[option];
  const highlightColorOf = (option: HighlightColor): string => hueSolid(option);
  // The swatch row: a radiogroup of the hues of the theme; the option without a colour is the crossed circle.
  const swatches = <T extends string>(options: readonly T[], nameOf: (option: T) => string, colorOf: (option: T) => string | undefined) =>
    options.map((option) => {
      const color = colorOf(option);
      return color === undefined ? { value: option, label: nameOf(option), none: true } : { value: option, label: nameOf(option), color };
    });
  const pickTint = (field: 'needs' | 'flag' | 'unread', picked: string): void => {
    const option = TINT_OPTIONS.find((candidate) => candidate === picked);
    if (option !== undefined) {
      patch({ [field]: option });
    }
  };
  const pickHighlight = (field: 'focusColor' | 'gradientColor', picked: string): void => {
    const option = HIGHLIGHT_COLORS.find((candidate) => candidate === picked);
    if (option !== undefined) {
      patch({ [field]: option });
    }
  };
  const tintGroup = (label: string, field: 'needs' | 'flag' | 'unread') => (
    <ColorPicker radio label={label} value={look[field]} options={swatches(TINT_OPTIONS, tintNameOf, tintColorOf)} onChange={(picked) => pickTint(field, picked)} />
  );
  return (
    <VerticalStack data-section="rows" gap="gap-2" padding="sm">
      <Text text="Rows" size="xs" weight="semibold" tone="muted" data={{ 'section-title': 'true' }} />
      <Text text="How the state of an agent looks in every layout. The list changes as you pick." size="xs" tone="muted" />
      {tintGroup('Needs you: row background', 'needs')}
      {tintGroup('Flagged: row background (the flag stays)', 'flag')}
      {tintGroup('Blue dot (done or unread): row background', 'unread')}
      <VerticalStack gap="gap-2" padding="sm">
        <Text text="Open row (the agent on screen)" size="xs" weight="medium" tone="muted" />
        <RadioGroup
          label="Background"
          value={look.focusBg}
          onChange={(focusBg) => {
            const option = ACTIVE_BACKGROUNDS.find((candidate) => candidate === focusBg);
            if (option !== undefined) {
              patch({ focusBg: option });
            }
          }}
          options={ACTIVE_BACKGROUNDS.map((option) => ({ value: option, label: ACTIVE_BACKGROUND_LABEL[option] }))}
        />
        <OptionToggle checked={look.focusBar} onToggle={(focusBar: boolean) => patch({ focusBar })} label="Bar on the left" hint="A 3 px bar on the left edge, with any background" />
        <OptionToggle checked={look.focusOutline} onToggle={(focusOutline: boolean) => patch({ focusOutline })} label="Outline" hint="A thin outline around the row, with any background" />
        <ColorPicker radio label="Highlight color (bar, outline, fill)" value={look.focusColor} options={swatches(HIGHLIGHT_COLORS, highlightNameOf, highlightColorOf)} onChange={(picked) => pickHighlight('focusColor', picked)} />
        <ColorPicker radio label="Gradient color" value={look.gradientColor} options={swatches(HIGHLIGHT_COLORS, highlightNameOf, highlightColorOf)} onChange={(picked) => pickHighlight('gradientColor', picked)} />
      </VerticalStack>
      <VerticalStack gap="gap-2" padding="sm">
        <Text text="Names" size="xs" weight="medium" tone="muted" />
        <OptionToggle checked={look.boldActive} onToggle={(boldActive: boolean) => patch({ boldActive })} label="Bold name for the active session" hint="Off: the open agent's name has the weight of the others" />
        <OptionToggle checked={look.dimIdle} onToggle={(dimIdle: boolean) => patch({ dimIdle })} label="Dim the name of idle sessions" hint="Off: every name has the same color" />
      </VerticalStack>
      <HorizontalStack justify="justify-end" padding="sm" paddingY="sm">
        <ButtonAction variant="secondary" label="Reset rows to defaults" onClick={() => setLook(DEFAULT_ROW_LOOK)} />
      </HorizontalStack>
    </VerticalStack>
  );
}
