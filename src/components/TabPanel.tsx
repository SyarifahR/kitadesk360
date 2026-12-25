import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

type Props = {
  active: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

export function TabPanel({ active, style, children }: Props) {
  const [opened, setOpened] = useState(active);
  const [kept, setKept] = useState<ReactNode>(children);
  if (active && !opened) setOpened(true);
  if (active && kept !== children) setKept(children);
  if (!opened && !active) return null;
  return <View style={active ? style : styles.hidden}>{active ? children : kept}</View>;
}

const styles = StyleSheet.create({
  hidden: {
    display: 'none',
  },
});
