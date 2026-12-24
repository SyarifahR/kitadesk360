import { TZDate } from '@date-fns/tz';
import { format } from 'date-fns';
import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, type Unsubscribe } from 'firebase/firestore';

import { isFeatureEnabled } from '@/config/features';
import { NOTIFY_SETTINGS, ORGS } from '@/lib/collections';
import { getFirebase } from '@/lib/firebase';
import { usePush } from '@/store/push';
import { useSession } from '@/store/session';

import { pushDevice } from './device';
import {
  buildBroadcast,
  buildPushMessages,
  inBatches,
  NOTIFY_SCHEMA_VERSION,
  parseNotifyRecord,
  PUSH_BATCH,
  UPDATES_CHANNEL,
  withToken,
  type Broadcast,
  type NotifyRecord,
  type NotifySettings,
  type Outgoing,
  type PushMessage,
} from './logic';

const FRESH_MS = 60_000;
const READ_TIMEOUT_MS = 2500;
const recent = new Map<string, { at: number; record: NotifyRecord }>();

function ref(orgId: string, uid: string) {
  return doc(getFirebase().db, ORGS, orgId, NOTIFY_SETTINGS, uid);
}

function stamp() {
  return { updatedAt: serverTimestamp(), schemaVersion: NOTIFY_SCHEMA_VERSION };
}

function within<T>(work: Promise<T>, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), READ_TIMEOUT_MS);
    work
      .then(resolve, () => resolve(fallback))
      .finally(() => clearTimeout(timer));
  });
}

async function readRecord(orgId: string, uid: string): Promise<NotifyRecord> {
  const key = `${orgId}:${uid}`;
  const known = recent.get(key);
  if (known && Date.now() - known.at < FRESH_MS) return known.record;
  const snap = await getDoc(ref(orgId, uid));
  const record = parseNotifyRecord(snap.data());
  recent.set(key, { at: Date.now(), record });
  return record;
}

export async function loadNotifyRecords(orgId: string, uids: string[]): Promise<Map<string, NotifyRecord>> {
  const unique = [...new Set(uids)];
  const records = await Promise.all(unique.map((uid) => within(readRecord(orgId, uid), parseNotifyRecord(undefined))));
  return new Map(unique.map((uid, index) => [uid, records[index]]));
}

export function listenToMyNotifySettings(
  orgId: string,
  uid: string,
  onChange: (record: NotifyRecord) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(ref(orgId, uid), (snap) => onChange(parseNotifyRecord(snap.data())), onError);
}

export async function saveMyNotifySettings(orgId: string, uid: string, patch: Partial<NotifySettings>): Promise<void> {
  await setDoc(ref(orgId, uid), { ...patch, ...stamp() }, { merge: true });
}

export async function addMyDevice(orgId: string, uid: string, token: string): Promise<void> {
  const { tokens } = parseNotifyRecord((await getDoc(ref(orgId, uid))).data());
  if (tokens.includes(token)) return;
  await setDoc(ref(orgId, uid), { tokens: withToken(tokens, token), ...stamp() }, { merge: true });
}

export async function removeMyDevice(orgId: string, uid: string, token: string): Promise<void> {
  const work = (async () => {
    const { tokens } = parseNotifyRecord((await getDoc(ref(orgId, uid))).data());
    if (!tokens.includes(token)) return;
    await setDoc(ref(orgId, uid), { tokens: tokens.filter((t) => t !== token), ...stamp() }, { merge: true });
  })();
  await within(work, undefined);
}

export async function forgetThisPhone(): Promise<void> {
  const { registered, setRegistered, setDevice } = usePush.getState();
  if (registered) await removeMyDevice(registered.orgId, registered.uid, registered.token);
  setRegistered(null);
  setDevice(null);
}

type Build = (recordOf: (uid: string) => NotifyRecord | undefined, sender: string, clock: string) => PushMessage[];

async function push(orgId: string, toUids: string[], build: Build): Promise<void> {
  if (toUids.length === 0 || !isFeatureEnabled('pushNotifications')) return;
  const records = await loadNotifyRecords(orgId, toUids);
  const { member, org } = useSession.getState();
  const clock = format(new TZDate(Date.now(), org?.timeZone ?? 'Asia/Kuala_Lumpur'), 'HH:mm');
  const messages = build((uid) => records.get(uid), member?.fullName ?? 'A teammate', clock);
  for (const batch of inBatches(messages, PUSH_BATCH)) await pushDevice.post(JSON.stringify(batch));
}

export async function pushNotices(orgId: string, outgoing: Outgoing[]): Promise<void> {
  await push(
    orgId,
    outgoing.map((o) => o.toUid),
    (recordOf, sender, clock) => buildPushMessages(outgoing, recordOf, sender, clock),
  );
}

export async function pushBroadcast(orgId: string, broadcast: Broadcast): Promise<void> {
  await push(orgId, broadcast.toUids, (recordOf, sender, clock) => buildBroadcast(broadcast, recordOf, sender, clock));
}

export async function sendTestPush(token: string): Promise<void> {
  await pushDevice.post(
    JSON.stringify([
      {
        to: token,
        title: 'KitaDesk360 test',
        body: 'Notifications from your team will look like this.',
        sound: 'default',
        priority: 'high',
        channelId: UPDATES_CHANNEL,
      },
    ]),
  );
}
