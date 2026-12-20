import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { AppText, Backdrop, Card, GradientHeader, HeaderIconButton, Screen, TextButton } from '@/components';
import { goBack } from '@/lib/navigation';
import { THEME_MODES, themeModeLabels, useThemePrefs, type ThemeMode } from '@/store/theme';
import {
  ACCENTS,
  accentLabels,
  BACKDROPS,
  backdropDescriptions,
  backdropLabels,
  buildColors,
  layout,
  makeStyles,
  radius,
  spacing,
  useColors,
  useScheme,
} from '@/theme';

const modeIcons = {
  system: 'brightness-auto',
  light: 'light-mode',
  dark: 'dark-mode',
} as const satisfies Record<ThemeMode, string>;

export function AppearanceScreen() {
  const colors = useColors();
  const styles = useStyles();
  const scheme = useScheme();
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
        <View style={styles.modes} accessibilityRole="radiogroup" accessibilityLabel="Theme">
          {THEME_MODES.map((m) => {
            const selected = mode === m;
            return (
              <Pressable
                key={m}
                onPress={() => setMode(m)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={`Theme: ${themeModeLabels[m]}`}
                style={[styles.mode, selected && styles.selected]}
              >
                <MaterialIcons name={modeIcons[m]} size={24} color={selected ? colors.primary : colors.textSecondary} aria-hidden />
                <AppText variant="label" color={selected ? colors.primary : colors.textPrimary} align="center">
                  {themeModeLabels[m]}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        {mode === 'system' ? (
          <AppText variant="caption" color={colors.textSecondary}>
            Your device is using {scheme} mode now.
          </AppText>
        ) : null}
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Accent colour
        </AppText>
        <View style={styles.accents} accessibilityRole="radiogroup" accessibilityLabel="Accent colour">
          {ACCENTS.map((a) => {
            const selected = accent === a;
            const swatch = buildColors(scheme, a);
            return (
              <Pressable
                key={a}
                onPress={() => setAccent(a)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={`Accent: ${accentLabels[a]}`}
                style={[styles.accent, selected && styles.selected]}
              >
                <View style={[styles.swatch, { backgroundColor: swatch.primary }]}>
                  {selected ? <MaterialIcons name="check" size={20} color={swatch.textOnPrimary} aria-hidden /> : null}
                </View>
                <AppText variant="label" align="center">
                  {accentLabels[a]}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Background
        </AppText>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          A subtle pattern behind your screens. Cards stay solid, so text is always easy to read.
        </AppText>
        <View style={styles.backdrops} accessibilityRole="radiogroup" accessibilityLabel="Background">
          {BACKDROPS.map((b) => {
            const selected = backdrop === b;
            return (
              <Pressable
                key={b}
                onPress={() => setBackdrop(b)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                accessibilityLabel={`Background: ${backdropLabels[b]}. ${backdropDescriptions[b]}`}
                style={[styles.tile, selected && styles.selected]}
              >
                <View style={styles.preview}>
                  <Backdrop style={b} strength={2.5} />
                  <View style={styles.previewHeader} />
                  <View style={styles.previewCard} />
                  <View style={[styles.previewCard, styles.previewCardShort]} />
                </View>
                <View style={styles.tileLabel}>
                  <AppText variant="label" color={selected ? colors.primary : colors.textPrimary} numberOfLines={1}>
                    {backdropLabels[b]}
                  </AppText>
                  {selected ? <MaterialIcons name="check-circle" size={18} color={colors.primary} aria-hidden /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <TextButton label="Reset to default" icon="restart-alt" onPress={reset} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    gap: spacing.md,
  },
  modes: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  mode: {
    flex: 1,
    minHeight: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.control,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  selected: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  accents: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  accent: {
    flex: 1,
    minHeight: layout.minTouchTarget + 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.control,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backdrops: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  tile: {
    flexBasis: '30%',
    flexGrow: 1,
    minWidth: 96,
    borderRadius: radius.control,
    borderWidth: 1.5,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  preview: {
    height: 120,
    backgroundColor: colors.background,
    padding: spacing.sm,
    gap: 6,
    overflow: 'hidden',
  },
  previewHeader: {
    height: 18,
    marginHorizontal: -spacing.sm,
    marginTop: -spacing.sm,
    marginBottom: 4,
    backgroundColor: colors.gradientStart,
  },
  previewCard: {
    height: 24,
    borderRadius: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewCardShort: {
    width: '70%',
  },
  tileLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.surface,
  },
}));
