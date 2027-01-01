import { useState, useEffect } from 'react';

/**
 * Debounces a value by the given delay.
 * @template T
 * @param {T} value - The value to debounce
 * @param {number} [delay=300] - Delay in milliseconds
 * @returns {T} The debounced value
 */
export function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
