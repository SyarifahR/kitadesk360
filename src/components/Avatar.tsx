import { Image, View } from 'react-native';

import { initials } from '@/features/auth/logic';
import { makeStyles, radius, useColors } from '@/theme';

import { AppText } from './AppText';

type Props = {
  name: string;
  photo?: string | null;
  size?: number;
  tone?: 'light' | 'onDark';
};

export function Avatar({ name, photo, size = 40, tone = 'light' }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const box = { width: size, height: size, borderRadius: radius.pill };
  if (photo) {
    return <Image source={{ uri: photo }} style={[box, styles.image]} aria-hidden accessibilityIgnoresInvertColors />;
  }
  const onDark = tone === 'onDark';
  return (
    <View style={[box, styles.initials, onDark && styles.onDark]} aria-hidden>
      <AppText
        variant={size >= 64 ? 'h2' : 'label'}
        color={onDark ? colors.white : colors.primary}
        maxFontSizeMultiplier={1}
      >
        {initials(name)}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  image: {
    backgroundColor: colors.surfaceMuted,
  },
  initials: {
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onDark: {
    backgroundColor: colors.onNavyPressed,
  },
}));
