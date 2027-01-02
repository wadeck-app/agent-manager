import { Banner, VerticalStack } from '@wadeck-app/dsl-ui';
import { YOLO_WARNING } from '#dsl-components/logic/forms/launchForm.js';

/** The visible warning while YOLO (bypassPermissions) is the chosen permission mode: shown in the dialog itself, never only in a tooltip. */
export function YoloWarning() {
  return (
    <VerticalStack data-yolo-warning="" gap="gap-0">
      <Banner variant="danger">{YOLO_WARNING}</Banner>
    </VerticalStack>
  );
}
