/**
 * @fork
 * @upstream ColorPicker
 * @lacks a swatch grid with arrow key navigation roving tab stop, focus ring on selected swatch, hover tint on unselected swatches, inline color circles and checked icon, crossed ban icon for none
 * @considered RadioGroup, Icon, ButtonAction, IconButton
 */
import React, { useId } from 'react';
import { Icon, Text, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { FOCUS_RING } from '../commons/uiUtils.js';

interface SwatchGroupProps<T extends string> {
  label: string;
  value: T;
  options: readonly T[];
  nameOf: (option: T) => string;
  colorOf: (option: T) => string | undefined;
  onPick: (option: T) => void;
}

export function SwatchGroup<T extends string>({
  label,
  value,
  options,
  nameOf,
  colorOf,
  onPick,
}: SwatchGroupProps<T>) {
  const labelId = useId();

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, option: T): void => {
    const index = options.indexOf(option);
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0) {
      return;
    }
    event.preventDefault();
    const next = options[(index + step + options.length) % options.length];
    if (next !== undefined) {
      onPick(next);
      const radios = event.currentTarget
        .closest('[role="radiogroup"]')
        ?.querySelectorAll<HTMLElement>('[role="radio"]');
      radios?.[(index + step + options.length) % options.length]?.focus();
    }
  };

  return (
    <VerticalStack gap="gap-1" padding="sm">
      <div id={labelId}>
        <Text text={label} size="xs" weight="semibold" tone="muted" />
      </div>
      <div
        role="radiogroup"
        aria-labelledby={labelId}
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '4px',
        }}
      >
        {options.map((option) => {
          const checked = option === value;
          const color = colorOf(option);

          return (
            <Tooltip key={option} content={nameOf(option)} describe={false}>
              <button
                role="radio"
                aria-checked={checked}
                aria-label={nameOf(option)}
                data-swatch={option}
                tabIndex={checked ? 0 : -1}
                type="button"
                className={`${FOCUS_RING}`.trim()}
                onClick={() => onPick(option)}
                onKeyDown={(event: React.KeyboardEvent<HTMLButtonElement>) =>
                  onKeyDown(event, option)
                }
                style={{
                  display: 'inline-flex',
                  height: '24px',
                  width: '24px',
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: '4px',
                  border: checked
                    ? '1px solid var(--color-primary)'
                    : '1px solid var(--color-border)',
                  boxShadow: checked
                    ? '0 0 0 1px var(--color-primary)'
                    : 'none',
                  cursor: 'pointer',
                  background: 'transparent',
                }}
                onMouseEnter={(e: React.MouseEvent<HTMLButtonElement>) => {
                  if (!checked) {
                    (e.currentTarget as HTMLElement).style.backgroundColor =
                      'var(--color-muted-bg)';
                  }
                }}
                onMouseLeave={(e: React.MouseEvent<HTMLButtonElement>) => {
                  if (!checked) {
                    (e.currentTarget as HTMLElement).style.backgroundColor =
                      'transparent';
                  }
                }}
              >
                {color === undefined ? (
                  <Icon
                    name="ban"
                    invisible
                    size="sm"
                    tone="muted"
                  />
                ) : (
                  <div
                    aria-hidden="true"
                    style={{
                      display: 'inline-flex',
                      height: '14px',
                      width: '14px',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '50%',
                      border: '1px solid var(--color-border)',
                      backgroundColor: color,
                    }}
                  >
                    {checked ? (
                      <Icon name="check" invisible size="xs" />
                    ) : null}
                  </div>
                )}
              </button>
            </Tooltip>
          );
        })}
      </div>
    </VerticalStack>
  );
}
