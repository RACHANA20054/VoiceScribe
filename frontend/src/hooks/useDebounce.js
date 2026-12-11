import { useEffect, useState } from 'react';

/** Returns `value` only after it has stopped changing for `delay` ms (used for search-as-you-type). */
export default function useDebounce(value, delay = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);

  return debounced;
}
