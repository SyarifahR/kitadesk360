import { act, render, screen } from '@testing-library/react-native';
import { useIsFocused } from 'expo-router';
import { Text } from 'react-native';

import { DEFAULT_THEME, useThemePrefs } from '@/store/theme';

import { ThemeScope } from '../ThemeScope';
import { takeTurn } from '../turns';
import { useLook } from '../useTheme';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn(() => true) }));

function Probe() {
  const { colors, backdrop } = useLook();
  return <Text testID="probe">{`${colors.accent} ${backdrop}`}</Text>;
}
const shown = () => screen.getByTestId('probe').props.children;
const page = () => (
  <ThemeScope>
    <Probe />
  </ThemeScope>
);

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(useIsFocused).mockReturnValue(true);
  useThemePrefs.setState(DEFAULT_THEME);
});
afterEach(() => jest.useRealTimers());

it('changes the page on screen straight away', async () => {
  await render(page());
  expect(shown()).toBe('royal mist');
  await act(async () => useThemePrefs.setState({ accent: 'gold', backdrop: 'waves' }));
  expect(shown()).toBe('gold waves');
});

it('changes a hidden page a moment later', async () => {
  jest.mocked(useIsFocused).mockReturnValue(false);
  await render(page());
  await act(async () => useThemePrefs.setState({ accent: 'teal' }));
  expect(shown()).toBe('royal mist');
  await act(async () => jest.advanceTimersByTime(1000));
  expect(shown()).toBe('teal mist');
});

it('catches up at once when a hidden page is opened', async () => {
  jest.mocked(useIsFocused).mockReturnValue(false);
  const view = await render(page());
  await act(async () => useThemePrefs.setState({ accent: 'teal' }));
  jest.mocked(useIsFocused).mockReturnValue(true);
  await view.rerender(page());
  expect(shown()).toBe('teal mist');
});

it('runs waiting pages one at a time and skips cancelled ones', () => {
  const done: string[] = [];
  takeTurn(() => done.push('a'));
  const cancel = takeTurn(() => done.push('b'));
  takeTurn(() => done.push('c'));
  cancel();
  jest.advanceTimersByTime(600);
  expect(done).toEqual(['a']);
  jest.advanceTimersByTime(150);
  expect(done).toEqual(['a', 'c']);
});
