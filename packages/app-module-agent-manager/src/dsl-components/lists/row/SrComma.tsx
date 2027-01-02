import { Text } from '@wadeck-app/dsl-ui';

/** The text of a screen reader between the name and the secondary text of a row, so that its accessible name reads "name, folder" whatever the look. */
export function SrComma() {
  return <Text text=", " visuallyHidden />;
}
