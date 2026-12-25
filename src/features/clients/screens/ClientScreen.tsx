import { MaterialIcons } from '@expo/vector-icons';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';

import { AppText, Card, EmptyState, FormMessage, GradientHeader, HeaderIconButton, LONG_TITLE, LinkText, RoundAction, Screen, SecondaryButton, TextButton } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import { ClientDealsCard } from '@/features/deals/components/ClientDealsCard';
import { formatWhen, statusLabels, telUrl, typeIcons, whatsappUrl, type Item } from '@/features/items/logic';
import type { Organisation } from '@/features/organisation/model';
import { useMembers } from '@/features/organisation/useMembers';
import { isFeatureEnabled } from '@/config/features';
import { seesAllSales } from '@/features/sales/visibility';
import { goBack } from '@/lib/navigation';
import { useNow } from '@/lib/useNow';
import { useNotice } from '@/store/notice';
import { usePendingDelete } from '@/store/pendingDelete';
import { useSession } from '@/store/session';
import { layout, makeStyles, radius, spacing, typeTone, useColors } from '@/theme';

import { former } from '@/features/organisation/former';
import { deleteClient, loadClientItems } from '../api';
import { canChangeClient, type Client } from '../logic';
import { useClient } from '../useClients';

const BACK = { pathname: '/sales', params: { section: 'clients' } } as const;

export function ClientScreen() {
  const colors = useColors();
  const params = useLocalSearchParams<{ id: string }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const org = useSession((s) => s.org);
  const uid = useSession((s) => s.user?.uid ?? null);
  const { client, error } = useClient(org?.id ?? null, id ?? null);

  if (!org || !uid) return null;

  return (
    <Screen
      header={
        <GradientHeader
          title={client?.name ?? 'Client'}
          subtitle={client?.company ?? undefined}
          left={<HeaderIconButton icon="arrow-back" label="Back" onPress={() => goBack(BACK)} />}
        />
      }
    >
      {error ? <FormMessage message="Could not load this client. Check your connection." /> : null}
      {client === undefined && !error ? <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading client" /> : null}
      {client === null && !error ? (
        <Card>
          <EmptyState icon="contacts" title="This client was deleted" message="Appointments keep the name and phone number." />
        </Card>
      ) : null}
      {client ? <ClientDetails client={client} org={org} uid={uid} /> : null}
    </Screen>
  );
}

function ClientDetails({ client, org, uid }: { client: Client; org: Organisation; uid: string }) {
  const { id: orgId, timeZone } = org;
  const colors = useColors();
  const styles = useStyles();
  const now = useNow();
  const permission = useSession((s) => s.member?.permission ?? null);
  const { byUid } = useMembers(orgId);
  const focused = useIsFocused();
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const [allItems, setItems] = useState<Item[] | null>(null);
  const items = allItems?.filter((i) => i.id !== pendingId) ?? null;
  const [itemsFailed, setItemsFailed] = useState(false);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (!focused) return undefined;
    let current = true;
    loadClientItems(orgId, uid, client.id).then(
      (list) => {
        if (!current) return;
        setItems(list);
        setItemsFailed(false);
      },
      () => current && setItemsFailed(true),
    );
    return () => {
      current = false;
    };
  }, [orgId, uid, client.id, focused, pendingId]);

  const open = (url: string) => {
    Linking.openURL(url).catch(() => setProblem('Could not open that on this device.'));
  };
  const call = client.phone ? telUrl(client.phone) : null;
  const whatsapp = client.phone ? whatsappUrl(client.phone) : null;

  const remove = async () => {
    setBusy(true);
    setProblem(null);
    try {
      await deleteClient(orgId, client.id);
      useNotice.getState().show('Client deleted');
      goBack(BACK);
    } catch (e) {
      setProblem(friendlyError(e));
      setBusy(false);
    }
  };

  return (
    <>
      <Card style={styles.card}>
        {client.name.length > LONG_TITLE ? <AppText variant="label">{client.name}</AppText> : null}
        {client.phone ? (
          <View style={styles.line}>
            <View style={styles.flex}>
              <AppText variant="caption" color={colors.textSecondary}>
                Phone
              </AppText>
              <AppText variant="label" selectable>
                {client.phone}
              </AppText>
            </View>
            {call ? <RoundAction icon="call" label="Call" onPress={() => open(call)} /> : null}
            {whatsapp ? <RoundAction icon="chat" label="WhatsApp" onPress={() => open(whatsapp)} /> : null}
          </View>
        ) : null}
        {client.email ? (
          <View style={styles.line}>
            <View style={styles.flex}>
              <AppText variant="caption" color={colors.textSecondary}>
                Email
              </AppText>
              <AppText variant="label" selectable>
                {client.email}
              </AppText>
            </View>
            <RoundAction icon="mail-outline" label="Email" onPress={() => open(`mailto:${client.email}`)} />
          </View>
        ) : null}
        {client.notes ? (
          <View>
            <AppText variant="caption" color={colors.textSecondary}>
              Notes
            </AppText>
            <LinkText variant="body" text={client.notes} onLinkError={() => setProblem('Could not open that link.')} />
          </View>
        ) : null}
        <AppText variant="caption" color={colors.textSecondary}>
          Added by {client.createdBy === uid ? 'you' : (byUid.get(client.createdBy)?.fullName ?? former(byUid, 'a former team member'))}
        </AppText>
        <FormMessage message={problem} />
        {asking ? (
          <View style={styles.confirm}>
            <AppText variant="bodySmall">Delete this client for everyone? Appointments keep the name and phone number. This cannot be undone.</AppText>
            <View style={styles.actions}>
              <TextButton label="Yes, delete" icon="delete-outline" onPress={() => void remove()} disabled={busy} />
              <TextButton label="Keep it" onPress={() => setAsking(false)} disabled={busy} />
            </View>
          </View>
        ) : canChangeClient(client, uid, permission) ? (
          <View style={styles.actions}>
            <TextButton label="Edit" icon="edit" onPress={() => router.push({ pathname: '/client-form', params: { id: client.id } })} />
            <TextButton label="Delete" icon="delete-outline" onPress={() => setAsking(true)} />
          </View>
        ) : null}
      </Card>

      {isFeatureEnabled('deals') ? <ClientDealsCard org={org} clientId={client.id} ownerUid={seesAllSales(org, permission) ? null : uid} /> : null}

      <Card style={styles.card}>
        <AppText variant="h3" accessibilityRole="header">
          Appointments and tasks
        </AppText>
        {items == null && !itemsFailed ? <ActivityIndicator color={colors.primary} accessibilityLabel="Loading items" /> : null}
        {itemsFailed ? <FormMessage message="Could not load these. Check your connection." /> : null}
        {items?.length === 0 ? (
          <AppText variant="body" color={colors.textSecondary}>
            Nothing yet.
          </AppText>
        ) : null}
        {items?.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => router.push({ pathname: '/item/[id]', params: { id: item.id } })}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}, ${formatWhen(item, timeZone, now)}, ${statusLabels[item.status]}`}
            style={({ pressed }) => [styles.item, pressed && styles.pressed]}
          >
            <MaterialIcons name={typeIcons[item.type]} size={20} color={typeTone(colors, item.type).solid} aria-hidden />
            <View style={styles.flex}>
              <AppText variant="label" numberOfLines={1}>
                {item.title}
              </AppText>
              <AppText variant="caption" numberOfLines={1} color={colors.textSecondary}>
                {formatWhen(item, timeZone, now)} · {statusLabels[item.status]}
              </AppText>
            </View>
            <MaterialIcons name="chevron-right" size={22} color={colors.textSecondary} aria-hidden />
          </Pressable>
        ))}
        <SecondaryButton
          compact
          label="New appointment"
          icon="add"
          onPress={() => router.push({ pathname: '/item/new', params: { type: 'appointment', client: client.id } })}
        />
      </Card>
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { gap: spacing.md },
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  confirm: { gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', marginLeft: -spacing.md },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.control,
  },
  pressed: { backgroundColor: colors.primaryLight },
}));
