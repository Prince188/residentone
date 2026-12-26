import { useState, useEffect } from "react";

/**
 * Delays updating the returned value until `delayMs` has elapsed since the last change.
 */
export default function useDebounce(value, delayMs = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
