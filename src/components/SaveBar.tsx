import { createContext, useContext, useLayoutEffect, useSyncExternalStore, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, makeStyles, spacing } from '@/theme';

import { KeyboardStick } from './keyboard';

type Slot = {
  get: () => ReactNode;
  set: (node: ReactNode) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createSaveBarSlot(): Slot {
  let node: ReactNode = null;
  const listeners = new Set<() => void>();
  return {
    get: () => node,
    set: (next) => {
      node = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const SaveBarContext = createContext<Slot | null>(null);

export function SaveBar({ children }: { children: ReactNode }) {
  const slot = useContext(SaveBarContext);
  useLayoutEffect(() => {
    slot?.set(children);
  }, [slot, children]);
  useLayoutEffect(() => () => slot?.set(null), [slot]);
  return slot ? null : children;
}

export function SaveBarSlot({ slot, maxWidth, onHeight }: { slot: Slot; maxWidth: number; onHeight: (height: number) => void }) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const node = useSyncExternalStore(slot.subscribe, slot.get, slot.get);
  if (!node) return null;
  return (
    <KeyboardStick>
      <View
        testID="save-bar"
        style={[styles.bar, { paddingBottom: insets.bottom + spacing.sm }]}
        onLayout={(e) => onHeight(e.nativeEvent.layout.height - insets.bottom)}
      >
        <View style={[styles.inner, { maxWidth }]}>{node}</View>
      </View>
    </KeyboardStick>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: {
    paddingTop: spacing.sm,
    paddingHorizontal: layout.screenPadding,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
  },
  inner: {
    width: '100%',
    alignSelf: 'center',
    gap: spacing.sm,
  },
}));
