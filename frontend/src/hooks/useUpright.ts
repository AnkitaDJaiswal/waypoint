import { useEffect, useState } from 'react';
import { isTouch } from './useTouchGrid';

const UPRIGHT = '(orientation: portrait)';

/** In plain words: true while a phone is held upright, false when it is turned sideways. Always false on the Mac. */
export function useUpright(): boolean {
  const [upright, setUpright] = useState(() => isTouch && matchMedia(UPRIGHT).matches);
  useEffect(() => {
    if (!isTouch) return;
    const query = matchMedia(UPRIGHT);
    const turned = () => setUpright(query.matches);
    query.addEventListener('change', turned);
    return () => query.removeEventListener('change', turned);
  }, []);
  return upright;
}
