import { Badge } from '@wadeck-app/dsl-ui';
import type { ModelDto } from '@/dsl-components/detail/deps.js';

/** The current model. An id that is not in the table is shown raw, with a warning look and a tooltip that says so. Earlier models are in the tooltip. */
export function ModelChip({ model, previous }: { model: ModelDto; previous: readonly ModelDto[] | undefined }) {
  const earlier = (previous ?? []).filter((entry) => entry.displayName !== model.displayName);
  const history = earlier.length === 0 ? '' : ` Before: ${earlier.map((entry) => entry.displayName).join(', ')}.`;
  if (!model.known) {
    return <Badge label={model.displayName} variant="warning" icon="triangle-alert" tone="subtle" focusable ariaLabel={`Model, unrecognised id ${model.displayName}`} title={`Unrecognised model id: ${model.id ?? model.displayName}. It is not in this page's model table, so the id is shown as it is.${history}`} />;
  }
  return <Badge label={model.displayName} tone="subtle" focusable ariaLabel={`Model ${model.displayName}`} title={`Model in use${model.id === undefined ? '' : ` (${model.id})`}.${history}`} />;
}
