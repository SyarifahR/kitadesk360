import { MaterialIcons } from '@expo/vector-icons';
import { router, useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Card, FormMessage, SecondaryButton } from '@/components';
import type { Organisation } from '@/features/organisation/model';
import { formatMoney } from '@/lib/money';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { loadClientDeals } from '../api';
import { stageLabels, type Deal } from '../logic';

export function ClientDealsCard({ org, clientId, ownerUid }: { org: Organisation; clientId: string; ownerUid: string | null }) {
  const colors = useColors();
  const styles = useStyles();
  const focused = useIsFocused();
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!focused) return undefined;
    let current = true;
    loadClientDeals(org.id, clientId, ownerUid).then(
      (list) => {
        if (!current) return;
        setDeals(list);
        setFailed(false);
      },
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [org.id, clientId, ownerUid, focused]);

  return (
    <Card style={styles.card}>
      <AppText variant="h3" accessibilityRole="header">
        Deals
      </AppText>
      {failed ? <FormMessage message="Could not load the deals. Check your connection." /> : null}
      {deals?.length === 0 ? (
        <AppText variant="body" color={colors.textSecondary}>
          Nothing yet.
        </AppText>
      ) : null}
      {deals?.map((d) => (
        <Pressable
          key={d.id}
          onPress={() => router.push({ pathname: '/deal/[id]', params: { id: d.id } })}
          accessibilityRole="button"
          accessibilityLabel={`${d.name}, ${formatMoney(d.value, org.currency)}, ${stageLabels[d.stage]}`}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        >
          <View style={styles.flex}>
            <AppText variant="label" numberOfLines={1}>
              {d.name}
            </AppText>
            <AppText variant="caption" color={colors.textSecondary}>
              {formatMoney(d.value, org.currency)} · {stageLabels[d.stage]}
            </AppText>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={colors.textSecondary} aria-hidden />
        </Pressable>
      ))}
      <SecondaryButton compact label="New deal" icon="add" onPress={() => router.push({ pathname: '/deal-form', params: { client: clientId } })} />
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { gap: spacing.md },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: layout.minTouchTarget, borderRadius: radius.control },
  pressed: { backgroundColor: colors.primaryLight },
}));
