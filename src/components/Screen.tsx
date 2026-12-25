import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { Dimensions, Keyboard, TextInput, View, type ScrollViewInstance, type ViewInstance } from 'react-native';
import Animated, { useAnimatedScrollHandler, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { scrollPadding } from '@/lib/scrollPadding';
import { layout, makeStyles, spacing } from '@/theme';

import { Backdrop } from './Backdrop';
import { createSaveBarSlot, SaveBarContext, SaveBarSlot } from './SaveBar';

export type ScreenHandle = { reveal: (view: ViewInstance) => void };

const SETTLE_MS = 1500;

type Props = {
  ref?: Ref<ScreenHandle>;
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

export function Screen({ ref, header, pinned, pinnedFlush = false, scrollY, scrollToY, scrollKey = '', children, scroll = true, wide = false, bottomInset = true }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const ownScrollY = useSharedValue(0);
  const offset = scrollY ?? ownScrollY;
  const [saveBar] = useState(createSaveBarSlot);
  const saveBarHeight = useRef(0);
  const [pinnedHeight, setPinnedHeight] = useState(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const pendingScroll = useRef<number | null>(null);
  const frameRef = useRef<ViewInstance>(null);
  const revealing = useRef<{ view: ViewInstance; until: number } | null>(null);

  const scrollToRevealed = () => {
    const target = revealing.current;
    if (!target || Date.now() > target.until) return;
    target.view.measureInWindow((_x, y) => {
      frameRef.current?.measureInWindow((_left, top) => {
        scrollRef.current?.scrollTo({ y: Math.max(0, offset.get() + y - top - pinnedHeight - spacing.sm), animated: true });
      });
    });
  };

  useImperativeHandle(ref, () => ({
    reveal: (view) => {
      revealing.current = { view, until: Date.now() + SETTLE_MS };
      scrollToRevealed();
    },
  }));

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
          const overlap = y + h + spacing.md + saveBarHeight.current - keyboardTop;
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
    <View style={[styles.content, { maxWidth, paddingBottom: Math.max(bottomInset ? insets.bottom : 0, keyboardHeight) + spacing.xl }]}>
      <SaveBarContext value={saveBar}>{children}</SaveBarContext>
    </View>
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
        <View ref={frameRef} style={styles.flex}>
          {pinnedArea}
          <Animated.ScrollView
            testID="screen-scroll"
            ref={scrollRef}
            style={[styles.flex, scrollPadding(pinnedHeight)]}
            contentContainerStyle={[styles.scroll, pinned ? { paddingTop: pinnedHeight } : null]}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={16}
            onScroll={onScroll}
            onScrollBeginDrag={() => {
              revealing.current = null;
            }}
            onContentSizeChange={(_w, h) => {
              scrollToRevealed();
              const y = pendingScroll.current;
              if (y != null && h > y) {
                pendingScroll.current = null;
                scrollRef.current?.scrollTo({ y, animated: false });
              }
            }}
          >
            {body}
          </Animated.ScrollView>
        </View>
      ) : (
        <>
          {pinnedArea}
          {body}
        </>
      )}
      <SaveBarSlot
        slot={saveBar}
        maxWidth={maxWidth - layout.screenPadding * 2}
        onHeight={(height) => {
          saveBarHeight.current = height;
        }}
      />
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
    zIndex: 1,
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
