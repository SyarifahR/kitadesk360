import { router } from 'expo-router';
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { listenToAllMyReminders, listenToSyncedOpenItems, tidyReminders } from '@/features/items/api';
import { isCut, itemLink, LIST_LIMITS, type Item } from '@/features/items/logic';
import { useNow } from '@/lib/useNow';
import { usePendingDelete } from '@/store/pendingDelete';
import { remindersLoaded, useReminders } from '@/store/reminders';
import { useSession } from '@/store/session';

import { collectReminders, dueReminders, upcomingReminders, type OffsetsByItem, type Reminder } from '../logic';
import { reminderPlatform } from '../notifications';
import { useReminderPermission } from '../usePermission';
import { ReminderBanner } from './ReminderBanner';

type Loaded<T> = { key: string; value: T } | null;

export function ReminderManager() {
  const orgId = useSession((s) => s.org?.id ?? null);
  const timeZone = useSession((s) => s.org?.timeZone ?? 'Asia/Kuala_Lumpur');
  const uid = useSession((s) => s.user?.uid ?? null);
  const pendingId = usePendingDelete((s) => s.pending?.item.id ?? null);
  const dismissed = useReminders((s) => s.dismissed);
  const dismiss = useReminders((s) => s.dismiss);
  const setReminders = useReminders((s) => s.setReminders);
  const syncRequest = useReminders((s) => s.syncRequest);
  const requestSync = useReminders((s) => s.requestSync);
  const { permission, request } = useReminderPermission();
  const now = useNow(15_000);
  const key = `${orgId}:${uid}`;
  const [items, setItems] = useState<Loaded<Item[]>>(null);
  const [offsets, setOffsets] = useState<Loaded<OffsetsByItem>>(null);
  const upcomingRef = useRef<Reminder[]>([]);

  useEffect(() => {
    if (!orgId || !uid) return undefined;
    const stopItems = listenToSyncedOpenItems(orgId, uid, (value) => setItems({ key, value }), () => undefined);
    const stopOffsets = listenToAllMyReminders(uid, orgId, (value) => setOffsets({ key, value }), () => undefined);
    return () => {
      stopItems();
      stopOffsets();
    };
  }, [orgId, uid, key]);

  useEffect(() => {
    const stopOpens = reminderPlatform.subscribeToOpens((link) => router.push(link));
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') requestSync();
    });
    return () => {
      stopOpens();
      appState.remove();
    };
  }, [requestSync]);

  const reminders = useMemo(() => {
    if (!uid || items?.key !== key || offsets?.key !== key) return null;
    return collectReminders(
      items.value.filter((i) => i.id !== pendingId),
      offsets.value,
      uid,
      timeZone,
    );
  }, [items, offsets, key, uid, timeZone, pendingId]);

  const canTidy = items?.key === key && uid != null && !isCut(items.value, 'mine', uid, LIST_LIMITS.open);
  const tidy = useEffectEvent(() => {
    if (!uid || !orgId || !items) return;
    tidyReminders(uid, orgId, new Set(items.value.map((i) => i.id))).catch(() => undefined);
  });

  useEffect(() => {
    if (canTidy) tidy();
  }, [canTidy, key]);

  useEffect(() => {
    setReminders(reminders);
  }, [reminders, setReminders]);

  const upcoming = useMemo(() => upcomingReminders(reminders ?? [], now), [reminders, now]);
  const signature = reminders == null ? null : upcoming.map((r) => `${r.fireKey}|${r.title}|${r.body}`).join('\n');

  useEffect(() => {
    upcomingRef.current = upcoming;
  }, [upcoming]);

  const status = permission?.status ?? null;
  const askable = status === 'undetermined' && permission?.canAskAgain === true && upcoming.length > 0;

  useEffect(() => {
    if (!askable) return undefined;
    let active = true;
    remindersLoaded()
      .then(() => {
        if (!active || useReminders.getState().asked) return undefined;
        useReminders.getState().markAsked();
        return request();
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [askable, request]);

  useEffect(() => {
    if (status !== 'granted' || signature == null) return;
    reminderPlatform.sync(upcomingRef.current).catch(() => undefined);
  }, [status, signature, syncRequest]);

  if (status == null || status === 'granted') return null;
  return (
    <ReminderBanner
      reminders={dueReminders(reminders ?? [], now, dismissed)}
      now={now}
      timeZone={timeZone}
      onOpen={(r) => {
        dismiss(r);
        router.push(itemLink(r.itemId));
      }}
      onDismiss={dismiss}
    />
  );
}
