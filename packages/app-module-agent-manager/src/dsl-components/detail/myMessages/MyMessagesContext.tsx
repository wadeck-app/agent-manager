import { useAbTest, useRegisterAbTests } from '@wadeck-app/dsl-ui';
import { createContext, useContext, type ReactNode } from 'react';
import { DEFAULT_MY_MESSAGES, MY_MESSAGES_AB_ID, MY_MESSAGES_CHOICES, type MyMessagesVariant } from '@/dsl-components/logic/myMessagesAb.js';

const Context = createContext<MyMessagesVariant>(DEFAULT_MY_MESSAGES);

/** The variant of the A/B test `my-messages` in force for the detail pane (`off` without a provider: a component used alone changes nothing). */
export function useMyMessagesVariant(): MyMessagesVariant {
  return useContext(Context);
}

export interface MyMessagesProviderProps {
  /** Forces a variant (tests, stories): the A/B test is then not declared. */
  variant?: MyMessagesVariant;
  children: ReactNode;
}

/** Declares the A/B test `my-messages` ONCE for the detail pane (dock row; the choice is kept in localStorage `ab.my-messages`, or forced by `?ab.my-messages=<id>`; the dock exists on the dev server only). */
export function MyMessagesProvider({ variant: forced, children }: MyMessagesProviderProps) {
  const test = useAbTest<MyMessagesVariant>({ id: MY_MESSAGES_AB_ID, label: 'My messages', initial: DEFAULT_MY_MESSAGES, options: MY_MESSAGES_CHOICES });
  useRegisterAbTests(forced === undefined ? [test] : []);
  return <Context.Provider value={forced ?? test.value}>{children}</Context.Provider>;
}
