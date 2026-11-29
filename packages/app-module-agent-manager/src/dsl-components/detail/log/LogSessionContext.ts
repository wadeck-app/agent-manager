import { createContext } from 'react';

/** The session whose log is drawn: a row asks the server for the full content of a shortened entry of THIS session. Absent outside a log. */
export const LogSessionContext = createContext<string | undefined>(undefined);
