import { FieldAutocomplete, HorizontalStack, Tag, Text, ToggleButton, Tooltip, VerticalStack } from '@wadeck-app/dsl-ui';
import { Fragment, useMemo } from 'react';
import { categoryCovers, categoryOptions, MAX_CATEGORIES, quickCategories, sortCategories, toggleCategory } from '../logic/forms/grantForm.js';
import type { RuleCategoryDto } from '../shared.js';

export interface CategoryFieldProps {
  /** Keep the array stable between renders (a state, or a memo): the field resets the text the user typed when it receives a new one. */
  categories: readonly RuleCategoryDto[];
  /** The chosen category names, in the order chosen (none yet: the whole list is offered on focus). */
  value: readonly string[];
  onChange: (names: string[]) => void;
  /** The most categories that can be chosen (default: the server's cap). */
  max?: number;
  disabled?: boolean;
  description?: string;
}

/**
 * The categories of a bypass, one or SEVERAL, each shown ONCE (no list of the selection beside the list of the choices): ONE row of chips, the most used ones first as
 * toggles (fixed order, see QUICK_CATEGORIES; pressed = chosen; the tooltip says what it covers), then the chosen categories that are not among them as removable chips,
 * in the order chosen. Below, an autocompleted field adds a rarer category (typing only filters the list; a pick ADDS and leaves the list). The plugin's rules carry no
 * description of a category, so only the quick ones have a tooltip text (grantForm.ts); the others are named by their chip. A click only chooses: the grant is made by the
 * confirm button of the dialog, whose sentence is the one place where the whole grant is read. At the cap nothing more can be added and the field says so. Shared by the
 * Add bypass dialog of one session and of a batch.
 */
export function CategoryField({ categories, value, onChange, max = MAX_CATEGORIES, disabled, description }: CategoryFieldProps) {
  // Only the categories not chosen yet are listed: the pick leaves the list, which also empties the text of the field (it resets on a new list).
  const options = useMemo(() => categoryOptions(sortCategories(categories.filter((rule) => !value.includes(rule.name)))), [categories, value]);
  const quick = useMemo(() => quickCategories(categories), [categories]);
  const others = value.filter((name) => !quick.includes(name));
  const full = value.length >= max;
  return (
    <VerticalStack gap="gap-2">
      {quick.length === 0 && others.length === 0 ? null : (
        <HorizontalStack gap="gap-2" wrap ariaLabel="Categories">
          {quick.map((name) => {
            const toggle = <ToggleButton size="sm" label={name} checked={value.includes(name)} onChange={() => onChange(toggleCategory(value, name, max))} disabled={disabled || (full && !value.includes(name))} />;
            const covers = categoryCovers(name);
            return covers === '' ? (
              <Fragment key={name}>{toggle}</Fragment>
            ) : (
              <Tooltip key={name} content={covers}>
                {toggle}
              </Tooltip>
            );
          })}
          {others.map((name) => (
            <Tag key={name} label={name} onRemove={disabled ? undefined : () => onChange(toggleCategory(value, name, max))} />
          ))}
        </HorizontalStack>
      )}
      <FieldAutocomplete
        label="Add a category"
        value=""
        onChange={(name) => onChange(toggleCategory(value, name, max))}
        options={options}
        disabled={disabled || full || options.length === 0}
        description={description}
        placeholder="Type to search the categories"
        showAllOnFocus
      />
      {full ? <Text text={`At most ${max} categories per request: remove one to add another.`} size="xs" tone="warning" /> : null}
    </VerticalStack>
  );
}
