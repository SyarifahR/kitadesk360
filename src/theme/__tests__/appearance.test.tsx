import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { AppearanceScreen } from '@/features/appearance/screens/AppearanceScreen';
import { DEFAULT_THEME, migrateTheme, useThemePrefs } from '@/store/theme';

import { buildColors } from '../colors';
import { makeStyles, useColors } from '../useTheme';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn(), canGoBack: jest.fn(() => false) } }));

const useProbeStyles = makeStyles((c) => ({ box: { backgroundColor: c.background } }));

function Probe() {
  const colors = useColors();
  const styles = useProbeStyles();
  return <Text testID="probe">{`${colors.scheme} ${colors.primary} ${String(styles.box.backgroundColor)}`}</Text>;
}

beforeEach(() => {
  useThemePrefs.setState(DEFAULT_THEME);
});

describe('theme preferences', () => {
  it('fills in missing or unknown saved values', () => {
    expect(migrateTheme(undefined)).toEqual(DEFAULT_THEME);
    expect(migrateTheme({ mode: 'dark', accent: 'purple', backdrop: 'grid' })).toEqual({
      mode: 'dark',
      accent: 'royal',
      backdrop: 'grid',
    });
  });

  it('builds each palette once and keeps it stable', () => {
    expect(buildColors('dark', 'teal')).toBe(buildColors('dark', 'teal'));
    expect(buildColors('light', 'gold').primary).not.toBe(buildColors('light', 'royal').primary);
  });

  it('switches colours and styles live', async () => {
    await render(<Probe />);
    expect(screen.getByTestId('probe').props.children).toBe('light #2457D6 #F4F6FB');
    useThemePrefs.getState().setMode('dark');
    useThemePrefs.getState().setAccent('gold');
    await render(<Probe />);
    expect(screen.getByTestId('probe').props.children).toBe(`dark #E8C06A ${buildColors('dark', 'gold').background}`);
  });
});

describe('AppearanceScreen', () => {
  it('saves theme, accent and background choices', async () => {
    await render(<AppearanceScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Theme: Dark' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Accent: Teal' }));
    await fireEvent.press(screen.getByRole('radio', { name: /^Background: Waves/ }));
    expect(useThemePrefs.getState()).toMatchObject({ mode: 'dark', accent: 'teal', backdrop: 'waves' });
    expect(screen.getByRole('radio', { name: 'Theme: Dark' }).props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Reset to default' }));
    expect(useThemePrefs.getState()).toMatchObject(DEFAULT_THEME);
  });
});
