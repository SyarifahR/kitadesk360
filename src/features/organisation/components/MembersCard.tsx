import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, Chip, FormMessage, PrimaryButton, TextButton } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { spacing, useColors } from '@/theme';

import { changeMemberRole, listenToMembers, removeMember } from '../api';
import { canChangeRole, canRemoveMember, permissionLabel, sortMembers, type Permission } from '../logic';
import type { Member } from '../model';
import { PersonRow } from './PersonRow';

type Props = {
  orgId: string;
  myUid: string;
  actor: Permission;
};

export function MembersCard({ orgId, myUid, actor }: Props) {
  const colors = useColors();
  const [members, setMembers] = useState<Member[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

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

  const run = async (uid: string, action: () => Promise<void>) => {
    setBusy(uid);
    setMessage(null);
    try {
      await action();
      setConfirmRemove(null);
    } catch (e) {
      setMessage(friendlyError(e));
    } finally {
      setBusy(null);
    }
  };

  const renderActions = (member: Member) => {
    const isSelf = member.uid === myUid;
    const roleChange = canChangeRole(actor, member.permission, isSelf);
    const removable = canRemoveMember(actor, member.permission, isSelf);
    if (!roleChange && !removable) return null;

    if (confirmRemove === member.uid) {
      return (
        <View style={styles.confirm}>
          <AppText variant="bodySmall">
            Remove {member.fullName}? They lose access to the team straight away. Their past activity stays in the
            history.
          </AppText>
          <View style={styles.actions}>
            <PrimaryButton
              label="Yes, remove"
              icon="person-remove"
              onPress={() => run(member.uid, () => removeMember(orgId, member.uid))}
              loading={busy === member.uid}
              style={styles.action}
            />
            <TextButton
              label="Cancel"
              onPress={() => setConfirmRemove(null)}
              disabled={busy !== null}
              style={styles.action}
            />
          </View>
        </View>
      );
    }

    const nextRole = member.permission === 'manager' ? 'member' : 'manager';
    return (
      <View style={styles.actions}>
        {roleChange ? (
          <TextButton
            label={nextRole === 'manager' ? 'Make Leader' : 'Make Member'}
            accessibilityLabel={`Make ${member.fullName} a ${nextRole === 'manager' ? 'Leader' : 'Member'}`}
            icon={nextRole === 'manager' ? 'arrow-upward' : 'arrow-downward'}
            onPress={() => run(member.uid, () => changeMemberRole(orgId, member.uid, nextRole))}
            loading={busy === member.uid}
            disabled={busy !== null}
            accessibilityHint={`Changes ${member.fullName}'s role`}
          />
        ) : null}
        {removable ? (
          <TextButton
            label="Remove"
            accessibilityLabel={`Remove ${member.fullName}`}
            icon="person-remove"
            onPress={() => setConfirmRemove(member.uid)}
            disabled={busy !== null}
            accessibilityHint={`Asks before removing ${member.fullName}`}
          />
        ) : null}
      </View>
    );
  };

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
            person={member}
            isYou={member.uid === myUid}
            right={
              <Chip
                label={permissionLabel(member.permission)}
                tone={member.permission === 'member' ? 'neutral' : 'primary'}
              />
            }
          >
            {renderActions(member)}
          </PersonRow>
        ))
      )}
      <FormMessage message={message} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.xs,
  },
  confirm: {
    gap: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
  },
});
