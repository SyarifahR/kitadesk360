import { useEffect } from 'react';

const ROLES = new Set(['checkbox', 'radio', 'switch', 'tab', 'menuitem']);

export function useSpaceKey(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (event.key !== ' ' || !(target instanceof HTMLElement) || !ROLES.has(target.getAttribute('role') ?? '')) return;
      event.preventDefault();
      if (!event.repeat && target.getAttribute('aria-disabled') !== 'true') target.click();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);
}
