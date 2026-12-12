/**
 * @fork
 * @upstream FormElement
 * @lacks 'a native form element wrapper to submit via an external button with form attribute and handle form submit event'
 * @considered Form, Dialog
 */

import type { ReactNode } from 'react';

export interface FormWrapperProps {
  id: string;
  onSubmit: (event: React.FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}

/** Native form wrapper for handling form submission with an external submit button via form attribute. */
export function FormWrapper({ id, onSubmit, children }: FormWrapperProps) {
  return (
    <form id={id} onSubmit={onSubmit}>
      {children}
    </form>
  );
}
