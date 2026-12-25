import type { ReactNode } from 'react';

export type ReadProgress = { stage: 'loading' | 'reading'; value: number };

export class ReaderError extends Error {
  readonly offline: boolean;

  constructor(offline: boolean) {
    super('The receipt could not be read');
    this.offline = offline;
  }
}

export type ReceiptReader = {
  host: ReactNode;
  read: (base64: string, onProgress: (progress: ReadProgress) => void) => Promise<string>;
};

export function toProgress(status: unknown, value: unknown): ReadProgress {
  const amount = typeof value === 'number' && Number.isFinite(value) ? Math.min(Math.max(value, 0), 1) : 0;
  return { stage: typeof status === 'string' && status.includes('recogniz') ? 'reading' : 'loading', value: amount };
}
