import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, makeStyles, spacing } from '@/theme';

import { Backdrop } from './Backdrop';

type Props = {
  header?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
  wide?: boolean;
  bottomInset?: boolean;
};

export function Screen({ header, children, scroll = true, wide = false, bottomInset = true }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const maxWidth = wide ? layout.maxDashboardWidth : layout.maxContentWidth;
  const body = (
    <View style={[styles.content, { maxWidth, paddingBottom: (bottomInset ? insets.bottom : 0) + spacing.xl }]}>{children}</View>
  );

  return (
    <View style={[styles.root, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <Backdrop />
      {scroll ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {header}
          {body}
        </ScrollView>
      ) : (
        <>
          {header}
          {body}
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scroll: {
    flexGrow: 1,
  },
  content: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    gap: layout.cardGap,
  },
}));
