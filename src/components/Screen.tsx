import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, makeStyles, spacing } from '@/theme';

import { Backdrop } from './Backdrop';

type Props = {
  header?: ReactNode;
  pinned?: ReactNode;
  onScrollY?: (y: number) => void;
  children: ReactNode;
  scroll?: boolean;
  wide?: boolean;
  bottomInset?: boolean;
};

export function Screen({ header, pinned, onScrollY, children, scroll = true, wide = false, bottomInset = true }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const maxWidth = wide ? layout.maxDashboardWidth : layout.maxContentWidth;
  const body = (
    <View style={[styles.content, { maxWidth, paddingBottom: (bottomInset ? insets.bottom : 0) + spacing.xl }]}>{children}</View>
  );

  return (
    <View style={[styles.root, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <Backdrop />
      {header}
      {pinned ? <View style={[styles.pinned, { maxWidth }]}>{pinned}</View> : null}
      {scroll ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          testID="screen-scroll"
          scrollEventThrottle={32}
          onScroll={onScrollY ? (e) => onScrollY(e.nativeEvent.contentOffset.y) : undefined}
        >
          {body}
        </ScrollView>
      ) : (
        body
      )}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
  },
  pinned: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  content: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: layout.screenPadding,
    paddingTop: spacing.lg,
    gap: layout.cardGap,
  },
}));
