import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, View } from 'react-native';

import { monthLabel, shiftMonth } from '@/lib/month';
import { layout, makeStyles, radius, useColors } from '@/theme';

import { AppText } from './AppText';

type Props = { month: string; latest: string; onChange: (month: string) => void };

export function MonthBar({ month, latest, onChange }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Arrow icon="chevron-left" label="Previous month" onPress={() => onChange(shiftMonth(month, -1))} />
      <AppText variant="h3" accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.label}>
        {monthLabel(month)}
      </AppText>
      <Arrow icon="chevron-right" label="Next month" disabled={month >= latest} onPress={() => onChange(shiftMonth(month, 1))} />
    </View>
  );
}

function Arrow({ icon, label, disabled, onPress }: { icon: 'chevron-left' | 'chevron-right'; label: string; disabled?: boolean; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-disabled={!!disabled}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <MaterialIcons name={icon} size={26} color={colors.primary} aria-hidden />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { flex: 1, textAlign: 'center' },
  arrow: {
    width: layout.minTouchTarget,
    height: layout.minTouchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  pressed: { backgroundColor: colors.primaryLight },
  disabled: { opacity: 0.3 },
}));
