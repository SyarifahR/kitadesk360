import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, View } from 'react-native';

import { AppText, Avatar, Card, EmptyState, FormMessage, LimitNote, RoundAction, SecondaryButton, TextField } from '@/components';
import { telUrl, whatsappUrl } from '@/features/items/logic';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { CLIENT_LIMIT, CLIENT_LIMITS, countText, searchClients } from '../logic';
import { useClients } from '../useClients';
import { OldNamesCard } from './OldNamesCard';

const PAGE = 50;

export function ClientsSection({ orgId, uid }: { orgId: string; uid: string }) {
  const colors = useColors();
  const styles = useStyles();
  const { clients, error } = useClients(orgId);
  const [search, setSearch] = useState('');
  const [shown, setShown] = useState(PAGE);
  const [problem, setProblem] = useState<string | null>(null);
  const matches = useMemo(() => searchClients(clients ?? [], search), [clients, search]);
  const open = (url: string) => {
    Linking.openURL(url).catch(() => setProblem('Could not open that on this device.'));
  };

  if (error) return <FormMessage message="Could not load your clients. Check your connection." />;
  if (!clients) return <ActivityIndicator color={colors.primary} size="large" accessibilityLabel="Loading clients" />;

  return (
    <>
      <OldNamesCard orgId={orgId} uid={uid} clients={clients} />
      {clients.length === 0 ? (
        <Card>
          <EmptyState
            icon="contacts"
            title="No clients yet"
            message="Add a client once, then pick them in appointments and tasks."
            actionLabel="New client"
            onAction={() => router.push('/client-form')}
          />
        </Card>
      ) : (
        <>
          <TextField
            label={countText(clients.length, 'client')}
            placeholder="Search name, company, phone or email"
            value={search}
            onChangeText={(v) => {
              setSearch(v);
              setShown(PAGE);
            }}
            maxLength={CLIENT_LIMITS.name}
            autoCorrect={false}
            autoCapitalize="none"
          />
          {clients.length >= CLIENT_LIMIT ? <LimitNote limit={CLIENT_LIMIT} what="clients" /> : null}
          <FormMessage message={problem} />
          {matches.length === 0 ? (
            <AppText variant="body" color={colors.textSecondary}>
              No client matches “{search.trim()}”.
            </AppText>
          ) : (
            <Card style={styles.card}>
              {matches.slice(0, shown).map((c) => {
                const call = c.phone ? telUrl(c.phone) : null;
                const whatsapp = c.phone ? whatsappUrl(c.phone) : null;
                const line = c.company ?? c.phone ?? c.email;
                return (
                  <View key={c.id} style={styles.row}>
                    <Pressable
                      onPress={() => router.push({ pathname: '/client/[id]', params: { id: c.id } })}
                      accessibilityRole="button"
                      accessibilityLabel={line ? `${c.name}, ${line}` : c.name}
                      style={({ pressed }) => [styles.main, pressed && styles.pressed]}
                    >
                      <Avatar name={c.name} size={36} />
                      <View style={styles.flex}>
                        <AppText variant="label" numberOfLines={1}>
                          {c.name}
                        </AppText>
                        {line ? (
                          <AppText variant="caption" numberOfLines={1} color={colors.textSecondary}>
                            {line}
                          </AppText>
                        ) : null}
                      </View>
                    </Pressable>
                    {call ? <RoundAction icon="call" label={`Call ${c.name}`} onPress={() => open(call)} /> : null}
                    {whatsapp ? <RoundAction icon="chat" label={`WhatsApp ${c.name}`} onPress={() => open(whatsapp)} /> : null}
                  </View>
                );
              })}
            </Card>
          )}
          {matches.length > shown ? <SecondaryButton label="Show more" onPress={() => setShown((n) => n + PAGE)} /> : null}
        </>
      )}
    </>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { padding: spacing.sm, gap: spacing.xs },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  main: {
    flex: 1,
    minHeight: layout.minTouchTarget + spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.control,
  },
  pressed: { backgroundColor: colors.primaryLight },
}));
