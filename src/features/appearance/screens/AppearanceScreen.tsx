import { MaterialIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Card, GradientHeader, HeaderIconButton, Screen, TextButton, type IconName } from '@/components';
import { goBack } from '@/lib/navigation';
import { THEME_MODES, themeModeLabels, useThemePrefs, type ThemeMode } from '@/store/theme';
import {
  ACCENTS,
  accentLabels,
  BACKDROPS,
  backdropDescriptions,
  backdropLabels,
  buildColors,
  makeStyles,
  radius,
  spacing,
  useColors,
  useLook,
} from '@/theme';

import { MiniScreen } from '../components/MiniScreen';

const modeIcons = {
  system: 'brightness-auto',
  light: 'light-mode',
  dark: 'dark-mode',
} as const satisfies Record<ThemeMode, string>;

export function AppearanceScreen() {
  const { colors, backdrop: shownBackdrop } = useLook();
  const styles = useStyles();
  const { mode, accent, backdrop, setMode, setAccent, setBackdrop, reset } = useThemePrefs();

  return (
    <Screen
      header={
        <GradientHeader
          title="Appearance"
          subtitle="Saved on this device only."
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack('/more')} />}
        />
      }
    >
      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Theme
        </AppText>
        <View style={styles.tiles} accessibilityRole="radiogroup" accessibilityLabel="Theme">
          {THEME_MODES.map((m) => (
            <Tile key={m} label={themeModeLabels[m]} name={`Theme: ${themeModeLabels[m]}`} icon={modeIcons[m]} selected={mode === m} onPress={() => setMode(m)}>
              {m === 'dark' ? null : <MiniScreen colors={buildColors('light', colors.accent)} backdrop={shownBackdrop} height={72} />}
              {m === 'light' ? null : <MiniScreen colors={buildColors('dark', colors.accent)} backdrop={shownBackdrop} height={72} />}
            </Tile>
          ))}
        </View>
        {mode === 'system' ? (
          <AppText variant="caption" color={colors.textSecondary}>
            Your device is using {colors.scheme} mode now.
          </AppText>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Colour
        </AppText>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          Changes the header, background, buttons and wallpaper.
        </AppText>
        <View style={styles.tiles} accessibilityRole="radiogroup" accessibilityLabel="Colour">
          {ACCENTS.map((a) => (
            <Tile key={a} label={accentLabels[a]} name={`Colour: ${accentLabels[a]}`} selected={accent === a} onPress={() => setAccent(a)}>
              <MiniScreen colors={buildColors(colors.scheme, a)} backdrop={shownBackdrop} height={72} />
            </Tile>
          ))}
        </View>
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Wallpaper
        </AppText>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          The picture behind your screens. Cards stay solid, so text is always easy to read.
        </AppText>
        <View style={styles.tiles} accessibilityRole="radiogroup" accessibilityLabel="Wallpaper">
          {BACKDROPS.map((b) => (
            <Tile
              key={b}
              label={backdropLabels[b]}
              name={`Wallpaper: ${backdropLabels[b]}. ${backdropDescriptions[b]}`}
              selected={backdrop === b}
              onPress={() => setBackdrop(b)}
            >
              <MiniScreen colors={colors} backdrop={b} height={124} />
            </Tile>
          ))}
        </View>
      </Card>

      <TextButton label="Reset to default" icon="restart-alt" onPress={reset} />
    </Screen>
  );
}

type TileProps = { label: string; name: string; icon?: IconName; selected: boolean; onPress: () => void; children: ReactNode };

function Tile({ label, name, icon, selected, onPress, children }: TileProps) {
  const colors = useColors();
  const styles = useStyles();
  const color = selected ? colors.primary : colors.textPrimary;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      aria-checked={selected}
      accessibilityLabel={name}
      style={[styles.tile, selected && styles.selected]}
    >
      <View style={styles.preview}>{children}</View>
      <View style={[styles.tileLabel, selected && styles.selectedLabel]}>
        {selected || icon ? <MaterialIcons name={selected ? 'check-circle' : (icon ?? 'check-circle')} size={16} color={color} aria-hidden /> : null}
        <AppText variant="caption" color={color} style={styles.tileText}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { gap: spacing.md },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    minWidth: 92,
    borderRadius: radius.control,
    borderWidth: 2,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  selected: { borderColor: colors.primary },
  preview: { flexDirection: 'row' },
  tileLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.xs,
    backgroundColor: colors.surface,
  },
  selectedLabel: { backgroundColor: colors.primaryLight },
  tileText: { flexShrink: 1 },
}));
