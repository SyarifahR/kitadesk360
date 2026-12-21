import type { ReactNode } from 'react';
import { View } from 'react-native';

import { AppText, Card, TextButton } from '@/components';
import { makeStyles, spacing, useColors } from '@/theme';

type Props = {
  title: string;
  action?: { label: string; onPress: () => void };
  empty?: string | null;
  children?: ReactNode;
};

export function SectionCard({ title, action, empty, children }: Props) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Card style={styles.card}>
      <View style={styles.head}>
        <AppText variant="h3" accessibilityRole="header" style={styles.flex}>
          {title}
        </AppText>
        {action ? <TextButton label={action.label} onPress={action.onPress} /> : null}
      </View>
      {empty ? (
        <AppText variant="bodySmall" color={colors.textSecondary}>
          {empty}
        </AppText>
      ) : (
        children
      )}
    </Card>
  );
}

const useStyles = makeStyles(() => ({
  card: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 320,
    gap: spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    gap: spacing.sm,
  },
  flex: {
    flex: 1,
  },
}));
