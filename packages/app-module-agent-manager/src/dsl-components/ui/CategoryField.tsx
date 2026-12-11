import { FieldAutocomplete } from '@wadeck-app/dsl-ui';
import { useMemo } from 'react';
import { categoryOptions, sortCategories } from '../logic/grantForm.js';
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
 * The category of a bypass, chosen in an autocompleted list sorted alphabetically (one choice among the plugin's categories: typing only filters the list,
 * the choice is the option picked). Shared by the Add bypass dialog of one session and of a batch.
 */
export function CategoryField({ categories, value, onChange, disabled, description }: CategoryFieldProps) {
  const options = useMemo(() => categoryOptions(sortCategories(categories)), [categories]);
  return <FieldAutocomplete label="Category" value={value} onChange={onChange} options={options} disabled={disabled} description={description} placeholder="Type to search the categories" />;
}
