import { onSnapshot, type Query } from 'firebase/firestore';

import { listenToList } from '../listenToList';

jest.mock('firebase/firestore', () => ({ onSnapshot: jest.fn(() => jest.fn()) }));

const snap = (fromCache: boolean, changes = 1) => ({ metadata: { fromCache }, docChanges: () => Array(changes).fill({}) });

function start() {
  const onChange = jest.fn();
  const onError = jest.fn();
  jest.mocked(onSnapshot).mockClear();
  const stop = listenToList({} as Query, onChange, onError);
  const [, , emit, fail] = jest.mocked(onSnapshot).mock.calls[0] as unknown as [unknown, unknown, (s: unknown) => void, (e: unknown) => void];
  return { onChange, onError, emit, fail, stop };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('waits for the server before showing a saved copy', () => {
  const { onChange, emit } = start();
  const fresh = snap(false);
  emit(snap(true));
  expect(onChange).not.toHaveBeenCalled();
  emit(fresh);
  jest.advanceTimersByTime(5000);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith(fresh);
});

it('shows the saved copy when the server does not answer', () => {
  const { onChange, emit } = start();
  const saved = snap(true);
  emit(saved);
  jest.advanceTimersByTime(2500);
  expect(onChange).toHaveBeenCalledWith(saved);
});

it('never shows the saved copy once access was refused', () => {
  const { onChange, onError, emit, fail } = start();
  emit(snap(true));
  fail(new Error('denied'));
  jest.advanceTimersByTime(5000);
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});
