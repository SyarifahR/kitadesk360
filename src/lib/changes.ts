import { useState } from 'react';

type Groups<T> = readonly (readonly (keyof T)[])[];

const ROLLBACK_MS = 300;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function withGroup<T extends object>(key: keyof T, groups: Groups<T>): readonly (keyof T)[] {
  return groups.find((group) => group.includes(key)) ?? [key];
}

export function changedFields<T extends object>(before: T, after: T, groups: Groups<T> = []): Partial<T> {
  const changed: Partial<T> = {};
  for (const key of Object.keys(after) as (keyof T)[]) {
    if (withGroup(key, groups).some((k) => !same(before[k], after[k]))) changed[key] = after[key];
  }
  return changed;
}

export function mergeDraft<T extends object>(before: T, draft: T, latest: T, groups: Groups<T> = []): T {
  return { ...latest, ...changedFields(before, draft, groups) };
}

export function afterRollback(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ROLLBACK_MS));
}

export function useLiveDraft<S, D extends object>(source: S | null, first: () => D, toDraft: (source: S) => D, groups: Groups<D>, paused = false) {
  const [draft, setDraft] = useState<D>(first);
  const [seen, setSeen] = useState(source);
  if (!paused && source !== seen) {
    setSeen(source);
    if (source && seen) setDraft((d) => mergeDraft(toDraft(seen), d, toDraft(source), groups));
  }
  return [draft, setDraft] as const;
}
