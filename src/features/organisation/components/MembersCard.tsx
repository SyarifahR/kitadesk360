import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { AppText, Card, Chip } from '@/components';
import { colors, spacing } from '@/theme';

import { listenToMembers } from '../api';
import { permissionLabel, sortMembers } from '../logic';
import type { Member } from '../model';
import { PersonRow } from './PersonRow';

type Props = {
  orgId: string;
  myUid: string;
};

export function MembersCard({ orgId, myUid }: Props) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(
    () =>
      listenToMembers(
        orgId,
        (next) => {
          setMembers(sortMembers(next));
          setLoadError(false);
        },
        () => setLoadError(true),
      ),
    [orgId],
  );

  return (
    <Card style={styles.card}>
      <AppText variant="h3" accessibilityRole="header">
        Team{members ? ` (${members.length})` : ''}
      </AppText>
      {loadError ? (
        <AppText variant="bodySmall" color={colors.errorText}>
          Could not load the team.
        </AppText>
      ) : members === null ? (
        <AppText variant="bodySmall" color={colors.textSecondary}>
          Loading…
        </AppText>
      ) : (
        members.map((member) => (
          <PersonRow
            key={member.uid}
            person={{ ...member, fullName: member.uid === myUid ? `${member.fullName} (you)` : member.fullName }}
            right={
              <Chip
                label={permissionLabel(member.permission)}
                tone={member.permission === 'member' ? 'neutral' : 'primary'}
              />
            }
          />
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
  },
});
