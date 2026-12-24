import { MaterialIcons } from '@expo/vector-icons';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View, type ScrollViewInstance } from 'react-native';

import { AppText, IconCircle } from '@/components';
import type { Member } from '@/features/organisation/model';
import { listenToMouseSwipe } from '@/lib/mouseSwipe';
import { useAppActive } from '@/lib/useAppActive';
import { useReduceMotion } from '@/lib/useReduceMotion';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { authorName, FLIP_MS, isNew, nextPage, pageAt, postedAt, type Announcement, type Reader } from '../logic';
import { NewPill } from './NewPill';

type Props = {
  posts: Announcement[];
  reader: Reader;
  byUid: Map<string, Member>;
  now: number;
  timeZone: string;
  onOpen: () => void;
};

export function AnnouncementFlipper({ posts, reader, byUid, now, timeZone, onOpen }: Props) {
  const colors = useColors();
  const styles = useStyles();
  const focused = useIsFocused();
  const active = useAppActive();
  const reduced = useReduceMotion();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [width, setWidth] = useState(0);
  const [position, setPosition] = useState(0);
  const [held, setHeld] = useState(false);
  const page = Math.min(position, posts.length - 1);
  const several = posts.length > 1;
  const flipping = several && width > 0 && focused && active && !held && !reduced;

  const goTo = (next: number, animated: boolean) => scrollRef.current?.scrollTo({ x: next * width, animated });

  useEffect(() => {
    if (!flipping) return undefined;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ x: nextPage(page, posts.length) * width, animated: true });
    }, FLIP_MS);
    return () => clearTimeout(timer);
  }, [flipping, page, posts.length, width]);

  useEffect(() => listenToMouseSwipe(scrollRef.current, posts.length), [posts.length]);

  const hold = () => setHeld(true);
  const release = () => setHeld(false);

  return (
    <View>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        scrollEnabled={several}
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onLayout={(event) => {
          const next = Math.round(event.nativeEvent.layout.width);
          if (next === width) return;
          setWidth(next);
          scrollRef.current?.scrollTo({ x: page * next, animated: false });
        }}
        onScroll={(event) => setPosition(pageAt(event.nativeEvent.contentOffset.x, width, posts.length))}
        accessibilityLabel="Latest announcements"
      >
        {posts.map((post) => {
          const fresh = isNew(post, reader);
          const author = authorName(byUid, post.authorUid);
          const when = postedAt(post, timeZone, now);
          return (
            <Pressable
              key={post.id}
              onPress={onOpen}
              onPressIn={hold}
              onPressOut={release}
              onHoverIn={hold}
              onHoverOut={release}
              onFocus={hold}
              onBlur={release}
              accessibilityRole="button"
              accessibilityLabel={`${fresh ? 'New announcement' : 'Announcement'}: ${post.title}. ${post.text}. ${author}, ${when}`}
              style={({ pressed }) => [styles.row, { width: width || '100%' }, pressed && styles.pressed]}
            >
              <IconCircle icon="campaign" size={20} />
              <View style={styles.flex}>
                <View style={styles.title}>
                  <AppText variant="label" numberOfLines={1} style={styles.shrink}>
                    {post.title}
                  </AppText>
                  {fresh ? <NewPill /> : null}
                </View>
                <AppText variant="bodySmall" numberOfLines={1}>
                  {post.text}
                </AppText>
                <AppText variant="caption" color={colors.textSecondary} numberOfLines={1}>
                  {author} · {when}
                </AppText>
              </View>
              <MaterialIcons name="chevron-right" size={20} color={colors.textSecondary} aria-hidden />
            </Pressable>
          );
        })}
      </ScrollView>
      {several ? (
        <Pressable
          onPress={() => goTo(nextPage(page, posts.length), !reduced)}
          accessibilityRole="button"
          accessibilityLabel={`Next announcement. Showing ${page + 1} of ${posts.length}`}
          style={styles.dots}
        >
          {posts.map((post, index) => (
            <View key={post.id} style={[styles.dot, index === page && styles.dotOn]} />
          ))}
        </Pressable>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget,
    paddingVertical: spacing.xs,
    borderRadius: radius.control,
  },
  pressed: {
    backgroundColor: colors.primaryLight,
  },
  flex: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  title: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    gap: spacing.sm,
    minWidth: 96,
    height: layout.minTouchTarget,
    marginBottom: -spacing.md,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.textSecondary,
    opacity: 0.5,
  },
  dotOn: {
    width: 20,
    backgroundColor: colors.primary,
    opacity: 1,
  },
}));
