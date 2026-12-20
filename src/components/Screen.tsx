import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Dimensions, Keyboard, TextInput, View, type ScrollViewInstance } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, makeStyles, spacing } from '@/theme';

import { Backdrop } from './Backdrop';

type Props = {
  header?: ReactNode;
  pinned?: ReactNode;
  pinnedFlush?: boolean;
  scrollY?: SharedValue<number>;
  scrollToY?: number;
  scrollKey?: string;
  children: ReactNode;
  scroll?: boolean;
  wide?: boolean;
  bottomInset?: boolean;
};

export function Screen({ header, pinned, pinnedFlush = false, scrollY, scrollToY, scrollKey = '', children, scroll = true, wide = false, bottomInset = true }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const ownScrollY = useSharedValue(0);
  const offset = scrollY ?? ownScrollY;
  const [pinnedHeight, setPinnedHeight] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const pendingScroll = useRef<number | null>(null);

  useEffect(() => {
    pendingScroll.current = scrollToY ?? null;
    if (scrollToY != null) scrollRef.current?.scrollTo({ y: scrollToY, animated: false });
  }, [scrollToY, scrollKey]);

  useEffect(() => {
    if (!scroll) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const shown = Keyboard.addListener('keyboardDidShow', (e) => {
      const height = e.endCoordinates.height;
      const keyboardTop = Math.min(e.endCoordinates.screenY, Dimensions.get('window').height - height);
      setKeyboardHeight(height);
      clearTimeout(timer);
      timer = setTimeout(() => {
        const input = TextInput.State.currentlyFocusedInput();
        input?.measureInWindow((_x, y, _w, h) => {
          const overlap = y + h + spacing.md - keyboardTop;
          if (overlap > 0) scrollRef.current?.scrollTo({ y: offset.get() + overlap, animated: true });
        });
      }, 50);
    });
    const hidden = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0));
    return () => {
      clearTimeout(timer);
      shown.remove();
      hidden.remove();
    };
  }, [scroll, offset]);
  const onScroll = useAnimatedScrollHandler({
    onScroll: (event) => {
      offset.set(Math.max(0, event.contentOffset.y));
    },
  });
  const maxWidth = wide ? layout.maxDashboardWidth : layout.maxContentWidth;
  const body = (
    <View style={[styles.content, { maxWidth, paddingBottom: Math.max(bottomInset ? insets.bottom : 0, keyboardHeight) + spacing.xl }]}>{children}</View>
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
            ref={scrollRef}
            style={styles.flex}
            contentContainerStyle={[styles.scroll, pinned ? { paddingTop: pinnedHeight } : null]}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onScroll={onScroll}
            onContentSizeChange={(_w, h) => {
              const y = pendingScroll.current;
              if (y != null && h > y) {
                pendingScroll.current = null;
                scrollRef.current?.scrollTo({ y, animated: false });
              }
            }}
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
