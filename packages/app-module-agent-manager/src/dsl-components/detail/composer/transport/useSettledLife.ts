import { useEffect, useRef, useState } from 'react';

/**
 * True while the transports are being probed again after the session came back (a resume) or went away (a stop): until the new probe answers, the held status
 * describes the OTHER state (after a resume it still says "ended"), so it is not shown as a block: the composer reads "checking" for that moment instead of a
 * false "this session has ended".
 */
export function useSettledLife(lifeKey: string, refresh: () => Promise<unknown>): boolean {
  const lastLife = useRef(lifeKey);
  // The life the last status answer is about.
  const [settledLife, setSettledLife] = useState(lifeKey);
  useEffect(() => {
    if (lastLife.current !== lifeKey) {
      lastLife.current = lifeKey;
      void refresh().then(() => setSettledLife(lifeKey));
    }
  }, [lifeKey, refresh]);
  return settledLife !== lifeKey;
}
