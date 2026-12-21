import { FieldAutocomplete, HorizontalStack, Tag, Text, ToggleButton, VerticalStack } from '@wadeck-app/dsl-ui';
import { useMemo } from 'react';
import { categoriesCover, categoryOptions, MAX_CATEGORIES, quickCategories, sortCategories, toggleCategory } from '../logic/grantForm.js';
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
 * The categories of a bypass, one or SEVERAL: the most used ones (fixed order, see QUICK_CATEGORIES) as toggles that each add or remove one, then the full list in an
 * autocompleted field sorted alphabetically (typing only filters the list; a pick ADDS to the selection and the picked one leaves the list), then the selection as
 * removable tags. A click only chooses: the grant is made by the confirm button of the dialog, after its sentence. At the cap nothing more can be added and the field
 * says so. Shared by the Add bypass dialog of one session and of a batch.
 */
export function CategoryField({ categories, value, onChange, max = MAX_CATEGORIES, disabled, description }: CategoryFieldProps) {
  // Only the categories not chosen yet are listed: the pick leaves the list, which also empties the text of the field (it resets on a new list).
  const options = useMemo(() => categoryOptions(sortCategories(categories.filter((rule) => !value.includes(rule.name)))), [categories, value]);
  const quick = useMemo(() => quickCategories(categories), [categories]);
  const covers = categoriesCover(value);
  const full = value.length >= max;
  return (
    <VerticalStack gap="gap-2">
      {quick.length === 0 ? null : (
        <VerticalStack gap="gap-1">
          <Text text="Most used" weight="medium" />
          <HorizontalStack gap="gap-2" wrap ariaLabel="Most used categories">
            {quick.map((name) => (
              <ToggleButton key={name} size="sm" label={name} checked={value.includes(name)} onChange={() => onChange(toggleCategory(value, name, max))} disabled={disabled || (full && !value.includes(name))} />
            ))}
          </HorizontalStack>
        </VerticalStack>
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
      {value.length === 0 ? null : (
        <HorizontalStack gap="gap-1.5" wrap ariaLabel="Chosen categories">
          {value.map((name) => (
            <Tag key={name} label={name} onRemove={disabled ? undefined : () => onChange(toggleCategory(value, name, max))} />
          ))}
        </HorizontalStack>
      )}
      {covers === '' ? null : <Text text={covers} size="xs" tone="muted" />}
    </VerticalStack>
  );
}
