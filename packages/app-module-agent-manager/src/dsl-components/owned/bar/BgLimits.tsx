import { Collapsible, CompactSelect, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';

/** Why a background session has no Interrupt: claude has no stop-turn command (checked in `claude --help` and the documented commands), only the terminal. */
export const BG_NO_INTERRUPT = 'A background session has no remote interrupt: claude has no stop-turn command, attach and press Esc in the terminal.';
export const BG_NO_MODE = 'The permission mode of a background session cannot be changed remotely.';

/** What a background session cannot do from this page, and why: the disclosure of the wide layout, and the list inside the details of the compact row. */
export function BgLimits({ permissionMode, asList = false }: { permissionMode: string | undefined; asList?: boolean }) {
  const list = (
    <VerticalStack as="ul" gap="gap-1" ariaLabel="What a background session cannot do from this page">
      <VerticalStack as="li">
        <Text text={BG_NO_INTERRUPT} />
      </VerticalStack>
      <VerticalStack as="li">
        <HorizontalStack gap="gap-1.5" align="items-center" wrap>
          <Text text="Mode" />
          <CompactSelect ariaLabel="Permission mode" disabled value={permissionMode ?? ''} onChange={() => undefined} options={[{ value: permissionMode ?? '', label: permissionMode ?? '(set at launch)' }]} />
          <Text text={BG_NO_MODE} />
        </HorizontalStack>
      </VerticalStack>
    </VerticalStack>
  );
  if (asList) {
    return list;
  }
  return <Collapsible title="Why are Interrupt and Permission mode not available?">{list}</Collapsible>;
}
