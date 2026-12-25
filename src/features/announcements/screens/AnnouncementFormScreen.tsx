import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';

import { AppText, Card, EmptyState, FormMessage, GradientHeader, HeaderIconButton, PrimaryButton, SaveBar, Screen, TextField } from '@/components';
import { friendlyError, hasErrors } from '@/features/auth/logic';
import { pushBroadcast } from '@/features/notifications/api';
import { useMembers } from '@/features/organisation/useMembers';
import { currentPage, goBack, whenOnPage } from '@/lib/navigation';
import { useNotice } from '@/store/notice';
import { useSession } from '@/store/session';
import { makeStyles, spacing, useColors } from '@/theme';

import { createAnnouncement, editAnnouncement, loadAnnouncement } from '../api';
import { canEditPost, canPost, TEXT_LIMIT, TITLE_LIMIT, validatePost, type Announcement, type PostErrors } from '../logic';

export function AnnouncementFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const colors = useColors();
  const orgId = useSession((s) => s.org?.id ?? null);
  const uid = useSession((s) => s.user?.uid ?? null);
  const permission = useSession((s) => s.member?.permission ?? null);
  const [found, setFound] = useState<Announcement | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!orgId || !id) return undefined;
    let current = true;
    loadAnnouncement(orgId, id).then(
      (post) => current && setFound(post),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [orgId, id]);

  if (!orgId || !uid) return null;

  const allowed = id ? found != null && canEditPost(found, uid, permission) : canPost(permission);
  const loading = !!id && found === undefined && !failed;

  return (
    <Screen
      header={
        <GradientHeader
          title={id ? 'Edit announcement' : 'New announcement'}
          subtitle="Everyone in your team can read it."
          left={<HeaderIconButton icon="close" label="Cancel" onPress={() => goBack('/announcements')} />}
        />
      }
    >
      {loading ? <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading" /> : null}
      {failed ? <FormMessage message="Could not load this announcement. Check your connection." /> : null}
      {allowed ? <AnnouncementForm orgId={orgId} uid={uid} post={found ?? null} /> : null}
      {!allowed && !loading && !failed ? (
        <Card>
          <EmptyState
            icon="campaign"
            title={id && found === null ? 'This announcement was deleted' : 'You cannot change this'}
            message={id ? 'Only the person who posted it can edit it.' : 'Only the Owner and Leaders can post announcements.'}
          />
        </Card>
      ) : null}
    </Screen>
  );
}

function AnnouncementForm({ orgId, uid, post }: { orgId: string; uid: string; post: Announcement | null }) {
  const colors = useColors();
  const styles = useStyles();
  const { members } = useMembers(orgId);
  const [title, setTitle] = useState(post?.title ?? '');
  const [text, setText] = useState(post?.text ?? '');
  const [errors, setErrors] = useState<PostErrors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const found = validatePost(title, text);
    setErrors(found);
    if (hasErrors(found)) {
      setProblem('Please fix the highlighted fields.');
      return;
    }
    const page = currentPage();
    setSaving(true);
    setProblem(null);
    try {
      if (post) {
        await editAnnouncement(orgId, post.id, title, text);
      } else {
        await createAnnouncement(orgId, uid, title, text);
        const toUids = (members ?? []).map((m) => m.uid).filter((u) => u !== uid);
        pushBroadcast(orgId, { topic: 'announcement', toUids, mentions: [], title: title.trim(), text: text.trim() }).catch(() => undefined);
      }
      useNotice.getState().show(post ? 'Announcement updated' : 'Announcement posted');
      whenOnPage(page, () => goBack('/announcements'));
    } catch (error) {
      setProblem(friendlyError(error));
      setSaving(false);
    }
  };

  return (
    <Card style={styles.card}>
      <TextField
        label="Title"
        value={title}
        onChangeText={setTitle}
        maxLength={TITLE_LIMIT}
        placeholder="For example: Office closed on Friday"
        error={errors.title}
      />
      <TextField
        label="Message"
        value={text}
        onChangeText={setText}
        maxLength={TEXT_LIMIT}
        multiline
        placeholder="What should everyone know?"
        error={errors.text}
      />
      <SaveBar saving={saving}>
        <FormMessage message={problem} />
        <PrimaryButton label={post ? 'Save changes' : 'Post to the team'} icon={post ? 'check' : 'campaign'} onPress={() => void save()} loading={saving} />
      </SaveBar>
      <AppText variant="caption" color={colors.textSecondary}>
        {post ? 'People are not notified again when you edit.' : 'It shows on everyone’s Home page, and on the phones of people who want announcements.'}
      </AppText>
    </Card>
  );
}

const useStyles = makeStyles(() => ({
  card: {
    gap: spacing.lg,
  },
}));
