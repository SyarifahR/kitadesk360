import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { layout, makeStyles, spacing } from '@/theme';

import { FormMessage } from './FormMessage';
import { KeyboardStick } from './keyboard';

const SLOW_MS = 4000;
const SLOW_TEXT = 'No answer yet. Check your connection. This is saved as soon as you are back online, so keep the app open.';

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

function SlowNote() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, []);
  return slow ? <FormMessage tone="info" message={SLOW_TEXT} /> : null;
}

export function SaveBar({ children, saving = false }: { children: ReactNode; saving?: boolean }) {
  const slot = useContext(SaveBarContext);
  const node = useMemo(
    () => (
      <>
        {saving ? <SlowNote /> : null}
        {children}
      </>
    ),
    [children, saving],
  );
  useLayoutEffect(() => {
    slot?.set(node);
  }, [slot, node]);
  useLayoutEffect(() => () => slot?.set(null), [slot]);
  return slot ? null : node;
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
