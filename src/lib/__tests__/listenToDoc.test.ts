import { onSnapshot, type DocumentReference } from 'firebase/firestore';

import { listenToDoc } from '../listenToDoc';

jest.mock('firebase/firestore', () => ({ onSnapshot: jest.fn(() => jest.fn()) }));

const snap = (data: object | null, fromCache: boolean) => ({ exists: () => data !== null, data: () => data, metadata: { fromCache } });

function start() {
  const onChange = jest.fn();
  jest.mocked(onSnapshot).mockClear();
  listenToDoc({} as DocumentReference, onChange, jest.fn());
  const [, options, emit] = jest.mocked(onSnapshot).mock.calls[0] as unknown as [unknown, unknown, (s: unknown) => void];
  return { onChange, options, emit };
}

it('reports a missing document once the server confirms it, even when the device already knew', () => {
  const { onChange, options, emit } = start();
  expect(options).toEqual({ includeMetadataChanges: true });
  emit(snap(null, true));
  expect(onChange).not.toHaveBeenCalled();
  emit(snap(null, false));
  expect(onChange).toHaveBeenCalledTimes(1);
});

it('reports only real changes', () => {
  const { onChange, emit } = start();
  emit(snap({ a: 1 }, true));
  emit(snap({ a: 1 }, false));
  expect(onChange).toHaveBeenCalledTimes(1);
  emit(snap({ a: 2 }, false));
  expect(onChange).toHaveBeenCalledTimes(2);
});
