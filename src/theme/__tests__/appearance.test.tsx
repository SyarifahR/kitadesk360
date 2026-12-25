import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { Backdrop } from '@/components';
import { AppearanceScreen } from '@/features/appearance/screens/AppearanceScreen';
import { DEFAULT_THEME, migrateTheme, useThemePrefs } from '@/store/theme';

import { BACKDROPS } from '../backdrops';
import { ACCENTS, buildColors } from '../colors';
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

  it('gives every accent its own header, background and wallpaper colours', () => {
    for (const scheme of ['light', 'dark'] as const) {
      const sets = ACCENTS.map((a) => buildColors(scheme, a));
      for (const key of ['background', 'gradientStart', 'gradientEnd', 'border', 'wash', 'washSecond'] as const) {
        expect(new Set(sets.map((c) => c[key])).size).toBe(ACCENTS.length);
      }
    }
  });

  it('switches colours and styles live', async () => {
    await render(<Probe />);
    expect(screen.getByTestId('probe').props.children).toBe('light #2457D6 #F1F5FF');
    useThemePrefs.getState().setMode('dark');
    useThemePrefs.getState().setAccent('gold');
    await render(<Probe />);
    expect(screen.getByTestId('probe').props.children).toBe(`dark #E8C06A ${buildColors('dark', 'gold').background}`);
  });
});

describe('Backdrop', () => {
  it.each(BACKDROPS.filter((b) => b !== 'plain'))('draws %s', async (style) => {
    await render(<Backdrop style={style} />);
    expect(screen.getByTestId(`backdrop-${style}`, { includeHiddenElements: true })).toBeTruthy();
  });

  it('draws nothing for plain', async () => {
    await render(<Backdrop style="plain" />);
    expect(screen.queryByTestId('backdrop-plain', { includeHiddenElements: true })).toBeNull();
  });
});

describe('AppearanceScreen', () => {
  it('saves theme, accent and background choices', async () => {
    await render(<AppearanceScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: 'Theme: Dark' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Colour: Teal' }));
    await fireEvent.press(screen.getByRole('radio', { name: /^Wallpaper: Waves/ }));
    expect(useThemePrefs.getState()).toMatchObject({ mode: 'dark', accent: 'teal', backdrop: 'waves' });
    expect(screen.getByRole('radio', { name: 'Theme: Dark' }).props.accessibilityState).toMatchObject({ checked: true });
    await fireEvent.press(screen.getByRole('button', { name: 'Reset to default' }));
    expect(useThemePrefs.getState()).toMatchObject(DEFAULT_THEME);
  });
});
