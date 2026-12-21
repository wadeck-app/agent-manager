import { useAbTest, useRegisterAbTests } from '@wadeck-app/dsl-ui';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import type { ChatLayoutId } from '@/commons/chatLayoutClasses.js';
import { CHAT_DESIGN_AB_ID, CHAT_DESIGN_CHOICES, DEFAULT_CHAT_DESIGN, type ChatDesignChoice } from '../logic/chatDesignAb.js';
import { DEFAULT_CHAT_LAYOUT, type ChatLayoutVariant } from '../logic/chatLayoutPref.js';

interface ChatLayoutControl {
  layout: ChatLayoutVariant;
  setLayout: (next: ChatLayoutVariant) => void;
  /** The design of the A/B test chat-message-design: `pref` follows the saved layout. */
  design: ChatDesignChoice;
}

// Without a provider (a test, a component used alone) the layout is the default and changing it fails loudly: a control that edits nothing must not look as if it worked.
const NO_PROVIDER: ChatLayoutControl = {
  layout: DEFAULT_CHAT_LAYOUT,
  design: DEFAULT_CHAT_DESIGN,
  setLayout: () => {
    throw new Error('The chat layout cannot be changed here: no ChatLayoutProvider above this control (the Workspace page provides one).');
  },
};

const Context = createContext<ChatLayoutControl>(NO_PROVIDER);

/** The SAVED layout of the messages of the log (logic/chatLayoutPref.ts): what the list menu and the log filter popup edit. */
export function useChatLayout(): ChatLayoutVariant {
  return useContext(Context).layout;
}

/** The layout the messages are drawn with: a design of the A/B test when one is chosen in the dock, else the saved layout. The log reads this one. */
export function useMessageLayout(): ChatLayoutId {
  const { layout, design } = useContext(Context);
  return design === 'pref' ? layout : design;
}

/** The layout and its setter, for the controls that edit it. */
export function useChatLayoutControl(): ChatLayoutControl {
  return useContext(Context);
}

const DESIGN_OPTIONS = CHAT_DESIGN_CHOICES;

export interface ChatLayoutProviderProps {
  layout: ChatLayoutVariant;
  setLayout: (next: ChatLayoutVariant) => void;
  /** Forces a design (tests, stories): the A/B test is then not declared. */
  design?: ChatDesignChoice;
  children: ReactNode;
}

/**
 * Provides the layout and declares the A/B test `chat-message-design` ONCE for the page (the dock row; the choice is kept in localStorage `ab.chat-message-design`,
 * or forced by `?ab.chat-message-design=<id>`). The dock exists on the dev server only.
 */
export function ChatLayoutProvider({ layout, setLayout, design: forced, children }: ChatLayoutProviderProps) {
  const test = useAbTest<ChatDesignChoice>({ id: CHAT_DESIGN_AB_ID, label: 'Chat messages', initial: DEFAULT_CHAT_DESIGN, options: DESIGN_OPTIONS });
  useRegisterAbTests(forced === undefined ? [test] : []);
  const design = forced ?? test.value;
  const value = useMemo(() => ({ layout, setLayout, design }), [layout, setLayout, design]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
