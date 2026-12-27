import { ButtonAction, Dialog, FieldText, FormScope, HorizontalStack, Text, VerticalStack } from '@wadeck-app/dsl-ui';
import { useId, useState } from 'react';
import { checkGroupName } from '#dsl-components/shared.js';

/**
 * The "New group" button of the list footer. It opens a small popup ABOVE the footer (an overlay anchored to the footer, so it never pushes the list and fits the
 * 240 px list pane): a name field, Create and Cancel. Enter creates, Escape, Cancel or a click outside close it and put the focus back on the button. A bad name is
 * said in the popup; a refusal of the server is shown by the page, and the popup stays so the name can be corrected.
 */
export function NewGroupControl({ onCreate }: { onCreate: (name: string) => Promise<boolean> }) {
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const close = (): void => {
    setOpen(false);
    setName('');
    setProblem('');
  };


  const submit = async (): Promise<void> => {
    const checked = checkGroupName(name);
    if (!checked.ok) {
      setProblem(checked.text);
      return;
    }
    setProblem('');
    setBusy(true);
    const created = await onCreate(checked.name);
    setBusy(false);
    if (created) {
      close();
    } else {
      setProblem('The group was not created: see the message at the top of the page.');
    }
  };

  const handleFieldKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'Enter' && !busy) {
      e.preventDefault();
      void submit();
    }
  };

  return (
    <>
      <Dialog
        title="New group"
        trigger={<ButtonAction variant="secondary" size="sm" icon="folder-plus" label="New group" />}
        open={open}
        onOpenChange={setOpen}
        dismissible={!busy}
        size="sm"
        actions={
          <HorizontalStack gap="gap-2" justify="justify-end">
            <ButtonAction variant="secondary" size="sm" label="Cancel" onClick={close} />
            <ButtonAction variant="primary" size="sm" label="Create" loading={busy} onClick={submit} />
          </HorizontalStack>
        }
      >
        <FormScope id={formId} onSubmit={submit}>
          <VerticalStack gap="gap-2" padding="sm">
            <FieldText
              label="Name of the new group"
              hideLabel
              value={name}
              onChange={setName}
              maxLength={80}
              placeholder="Name of the group"
              error={problem}
              size="sm"
              onKeyDown={handleFieldKeyDown}
            />
            {problem !== '' ? (
              <Text text={problem} tone="danger" size="sm" />
            ) : null}
          </VerticalStack>
        </FormScope>
      </Dialog>
    </>
  );
}
