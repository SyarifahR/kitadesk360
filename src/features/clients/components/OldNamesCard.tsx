import { MaterialIcons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Card, FormMessage, PrimaryButton } from '@/components';
import { friendlyError } from '@/features/auth/logic';
import type { Item } from '@/features/items/logic';
import { useNotice } from '@/store/notice';
import { layout, makeStyles, radius, spacing, useColors } from '@/theme';

import { addFoundNames, loadItemsWithOldNames } from '../api';
import { ADD_BATCH, countText, findOldNames, type Client } from '../logic';

export function OldNamesCard({ orgId, uid, clients }: { orgId: string; uid: string; clients: Client[] }) {
  const colors = useColors();
  const styles = useStyles();
  const [items, setItems] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [changed, setChanged] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    loadItemsWithOldNames(orgId, uid).then(
      (list) => current && setItems(list),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [orgId, uid]);

  const found = useMemo(() => findOldNames(items, clients, uid), [items, clients, uid]);
  if (found.length === 0) return null;

  const isTicked = (key: string, hidden: boolean) => changed[key] ?? !hidden;
  const ticked = found.filter((f) => isTicked(f.key, f.hidden)).slice(0, ADD_BATCH);

  const add = async () => {
    setSaving(true);
    setProblem(null);
    try {
      await addFoundNames(orgId, uid, ticked);
      const done = new Set(ticked.flatMap((f) => f.itemIds));
      setItems((list) => list.filter((i) => !done.has(i.id)));
      useNotice.getState().show(`${countText(ticked.length, 'client')} added`);
    } catch (e) {
      setProblem(friendlyError(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card style={styles.card}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        aria-expanded={open}
        accessibilityLabel={`${countText(found.length, 'name')} found in your appointments`}
        style={({ pressed }) => [styles.head, pressed && styles.pressed]}
      >
        <MaterialIcons name="person-search" size={24} color={colors.primary} aria-hidden />
        <View style={styles.flex}>
          <AppText variant="label">{countText(found.length, 'name')} found in your appointments</AppText>
          <AppText variant="caption" color={colors.textSecondary}>
            {open ? 'Tick the ones you want in the clients list.' : 'Tap to choose which ones to add.'}
          </AppText>
        </View>
        <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={24} color={colors.textSecondary} aria-hidden />
      </Pressable>
      {open ? (
        <>
          <View>
            {found.map((f) => {
              const checked = isTicked(f.key, f.hidden);
              const details = [
                f.phone,
                countText(f.itemIds.length, 'appointment'),
                f.match ? `links to ${f.match.name}` : null,
                f.hidden ? 'not visible to the team now' : null,
              ]
                .filter(Boolean)
                .join(' · ');
              return (
                <Pressable
                  key={f.key}
                  onPress={() => setChanged((c) => ({ ...c, [f.key]: !checked }))}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked }}
                  aria-checked={checked}
                  accessibilityLabel={`${f.name}, ${details}`}
                  style={({ pressed }) => [styles.row, pressed && styles.pressed]}
                >
                  <MaterialIcons name={checked ? 'check-box' : 'check-box-outline-blank'} size={22} color={checked ? colors.primary : colors.textSecondary} aria-hidden />
                  <View style={styles.flex}>
                    <AppText variant="label" numberOfLines={1}>
                      {f.name}
                    </AppText>
                    <AppText variant="caption" color={colors.textSecondary}>
                      {details}
                    </AppText>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <AppText variant="caption" color={colors.textSecondary}>
            Everyone in your team can see the clients you add. Your appointments keep their details, and names you leave out stay as they are.
          </AppText>
          <FormMessage message={problem} />
          <PrimaryButton
            label={ticked.length ? `Add ${countText(ticked.length, 'client')}` : 'Tick at least one name'}
            icon="check"
            onPress={() => void add()}
            loading={saving}
            disabled={ticked.length === 0}
          />
        </>
      ) : null}
    </Card>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { gap: spacing.sm, padding: spacing.md },
  flex: { flex: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: layout.minTouchTarget,
    borderRadius: radius.control,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 52,
    borderRadius: radius.control,
  },
  pressed: { backgroundColor: colors.primaryLight },
}));
