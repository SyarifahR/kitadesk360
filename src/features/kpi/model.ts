import { MEASURES, NO_NUMBERS, type Numbers, type Targets } from './logic';

export const TARGET_SCHEMA_VERSION = 1;

type Data = Record<string, unknown> | undefined;

export function targetId(uid: string, month: string): string {
  return `${uid}_${month}`;
}

function parseNumbers(value: unknown): Numbers | null {
  if (!value || typeof value !== 'object') return null;
  const source = value as Record<string, unknown>;
  const numbers = { ...NO_NUMBERS };
  for (const measure of MEASURES) {
    const found = source[measure];
    if (typeof found === 'number' && Number.isFinite(found) && found > 0) numbers[measure] = Math.round(found);
  }
  return numbers;
}

export function parseTargets(data: Data): Targets | null {
  if (!data || typeof data.uid !== 'string' || typeof data.month !== 'string') return null;
  return { uid: data.uid, month: data.month, targets: parseNumbers(data.targets), proposal: parseNumbers(data.proposal) };
}
