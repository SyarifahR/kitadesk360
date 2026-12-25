import { startTransition, useEffect, useState } from 'react';

export const ROWS_AT_ONCE = 10;
const PAUSE_MS = 32;

export function useGrowing(total: number, step = ROWS_AT_ONCE): number {
  const [count, setCount] = useState(step);
  const growing = count < total;

  useEffect(() => {
    if (!growing) return undefined;
    const timer = setTimeout(() => startTransition(() => setCount((c) => c + step)), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [growing, count, step]);

  return count;
}
