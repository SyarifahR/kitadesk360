import { View } from 'react-native';

import { makeStyles, radius, useColors } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

type Person = { uid: string; name: string; photo?: string | null };

type Props = {
  people: Person[];
  size?: number;
  max?: number;
};

export function AvatarStack({ people, size = 28, max = 3 }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <View style={styles.row} aria-hidden>
      {shown.map((p, i) => (
        <View key={p.uid} style={[styles.ring, { marginLeft: i === 0 ? 0 : -size / 3, borderRadius: radius.pill }]}>
          <Avatar name={p.name} photo={p.photo} size={size} />
        </View>
      ))}
      {extra > 0 ? (
        <View style={[styles.ring, styles.more, { width: size + 4, height: size + 4, marginLeft: -size / 3 }]}>
          <AppText variant="caption" color={colors.textSecondary} maxFontSizeMultiplier={1}>
            +{extra}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ring: {
    borderWidth: 2,
    borderColor: colors.surface,
  },
  more: {
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
