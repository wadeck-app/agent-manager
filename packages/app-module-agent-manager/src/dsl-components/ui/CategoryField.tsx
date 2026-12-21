import { FieldAutocomplete, HorizontalStack, Text, ToggleButton, VerticalStack } from '@wadeck-app/dsl-ui';
import { useMemo } from 'react';
import { categoryCovers, categoryOptions, quickCategories, sortCategories } from '../logic/grantForm.js';
import type { RuleCategoryDto } from '../shared.js';

export interface CategoryFieldProps {
  /** Keep the array stable between renders (a state, or a memo): the field resets the text the user typed when it receives a new one. */
  categories: readonly RuleCategoryDto[];
  /** The chosen category name, '' when none is chosen yet (the whole list is then offered on focus). */
  value: string;
  onChange: (name: string) => void;
  disabled?: boolean;
  description?: string;
}

/**
 * The category of a bypass: the most used ones (fixed order, see QUICK_CATEGORIES) as one-click toggles, then the full list in an autocompleted field sorted
 * alphabetically (typing only filters the list). A click only chooses: the grant is made by the confirm button of the dialog, after its sentence. Shared by the Add
 * bypass dialog of one session and of a batch.
 */
export function CategoryField({ categories, value, onChange, disabled, description }: CategoryFieldProps) {
  const options = useMemo(() => categoryOptions(sortCategories(categories)), [categories]);
  const quick = useMemo(() => quickCategories(categories), [categories]);
  const covers = categoryCovers(value);
  return (
    <VerticalStack gap="gap-2">
      {quick.length === 0 ? null : (
        <VerticalStack gap="gap-1">
          <Text text="Most used" weight="medium" />
          <HorizontalStack gap="gap-2" wrap ariaLabel="Most used categories">
            {quick.map((name) => (
              <ToggleButton key={name} size="sm" label={name} checked={value === name} onChange={() => onChange(name)} disabled={disabled} />
            ))}
          </HorizontalStack>
          {covers === '' ? null : <Text text={covers} size="xs" tone="muted" />}
        </VerticalStack>
      )}
      <FieldAutocomplete label="Category" value={value} onChange={onChange} options={options} disabled={disabled} description={description} placeholder="Type to search the categories" />
    </VerticalStack>
  );
}
