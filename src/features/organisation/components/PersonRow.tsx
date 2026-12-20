import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components';
import { displayJobTitle } from '@/features/auth/logic';
import type { JobTitle } from '@/features/auth/logic';
import { colors, radius, spacing } from '@/theme';

type Props = {
  person: { fullName: string; username: string; jobTitle: JobTitle; jobTitleOther: string | null };
  right?: ReactNode;
  children?: ReactNode;
  isYou?: boolean;
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export function PersonRow({ person, right, children, isYou = false }: Props) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <View style={styles.avatar} aria-hidden>
          <AppText variant="label" color={colors.primary}>
            {initials(person.fullName)}
          </AppText>
        </View>
        <View style={styles.text}>
          <AppText variant="label">{isYou ? `${person.fullName} (you)` : person.fullName}</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            @{person.username} · {displayJobTitle(person)}
          </AppText>
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    gap: 2,
  },
});
