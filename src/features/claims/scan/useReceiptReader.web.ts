import { useMemo } from 'react';
import type { Worker } from 'tesseract.js';

import { ReaderError, toProgress, type ReadProgress, type ReceiptReader } from './reader.types';

let starting: Promise<Worker> | null = null;
let report: ((progress: ReadProgress) => void) | null = null;

function getWorker(): Promise<Worker> {
  if (!starting) {
    starting = import('tesseract.js').then(({ createWorker }) => createWorker('eng', 1, { logger: (m) => report?.(toProgress(m.status, m.progress)) }));
    starting.catch(() => {
      starting = null;
    });
  }
  return starting;
}

const read: ReceiptReader['read'] = async (base64, onProgress) => {
  report = onProgress;
  onProgress({ stage: 'loading', value: 0 });
  try {
    const worker = await getWorker();
    const result = await worker.recognize(`data:image/jpeg;base64,${base64}`);
    return result.data.text;
  } catch {
    throw new ReaderError(!navigator.onLine);
  } finally {
    report = null;
  }
};

export function useReceiptReader(): ReceiptReader {
  return useMemo(() => ({ host: null, read }), []);
}
