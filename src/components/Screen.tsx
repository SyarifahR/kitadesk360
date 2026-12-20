import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, makeStyles, spacing } from '@/theme';

import { Backdrop } from './Backdrop';

type Props = {
  header?: ReactNode;
  pinned?: ReactNode;
  pinnedFlush?: boolean;
  scrollY?: SharedValue<number>;
  children: ReactNode;
  scroll?: boolean;
  wide?: boolean;
  bottomInset?: boolean;
};

export function Screen({ header, pinned, pinnedFlush = false, scrollY, children, scroll = true, wide = false, bottomInset = true }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const ownScrollY = useSharedValue(0);
  const offset = scrollY ?? ownScrollY;
  const [pinnedHeight, setPinnedHeight] = useState(0);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      offset.set(Math.max(0, event.contentOffset.y));
    },
  });
  const maxWidth = wide ? layout.maxDashboardWidth : layout.maxContentWidth;
  const body = (
    <View style={[styles.content, { maxWidth, paddingBottom: (bottomInset ? insets.bottom : 0) + spacing.xl }]}>{children}</View>
  );
  const pinnedArea = pinned ? (
    <View
      style={[styles.pinnedWrap, pinnedFlush ? styles.flush : null, scroll ? styles.pinnedFloat : null]}
      onLayout={(e) => setPinnedHeight(Math.ceil(e.nativeEvent.layout.height))}
    >
      <View style={[styles.pinned, { maxWidth }]}>{pinned}</View>
    </View>
  ) : null;

  return (
    <View style={[styles.root, { paddingLeft: insets.left, paddingRight: insets.right }]}>
      <Backdrop />
      {header}
      {scroll ? (
        <View style={styles.flex}>
          <Animated.ScrollView
            testID="screen-scroll"
            style={styles.flex}
            contentContainerStyle={[styles.scroll, pinned ? { paddingTop: pinnedHeight } : null]}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onScroll={onScroll}
          >
            {body}
          </Animated.ScrollView>
          {pinnedArea}
        </View>
      ) : (
        <>
          {pinnedArea}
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
  flex: {
    flex: 1,
  },
  scroll: {
    flexGrow: 1,
  },
  pinnedWrap: {
    width: '100%',
    backgroundColor: colors.background,
    paddingBottom: spacing.xs,
  },
  flush: {
    paddingBottom: 0,
  },
  pinnedFloat: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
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
