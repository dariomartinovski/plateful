import { useEffect, useState } from 'react';

import { today } from '../../lib/dates';

/** Today's date, updated when the day changes while the app is open. */
export function useToday() {
  const [value, setValue] = useState(() => today());
  useEffect(() => {
    const id = window.setInterval(() => setValue(today()), 60_000);
    return () => window.clearInterval(id);
  }, []);
  return value;
}
