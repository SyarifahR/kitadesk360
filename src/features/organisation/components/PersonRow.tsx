import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Avatar } from '@/components';
import { displayJobTitle } from '@/features/auth/logic';
import type { JobTitle } from '@/features/auth/logic';
import { spacing, useColors } from '@/theme';

type Props = {
  person: {
    fullName: string;
    username: string;
    jobTitle: JobTitle;
    jobTitleOther: string | null;
    photo?: string | null;
  };
  right?: ReactNode;
  children?: ReactNode;
  isYou?: boolean;
};

export function PersonRow({ person, right, children, isYou = false }: Props) {
  const colors = useColors();
  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <Avatar name={person.fullName} photo={person.photo} />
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
  text: {
    flex: 1,
    gap: 2,
  },
});
