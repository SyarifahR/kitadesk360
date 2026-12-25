import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

import { FirebaseError, initializeApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  runTransaction,
  serverTimestamp,
  terminate,
  Timestamp,
  where,
  writeBatch,
  type DocumentReference,
  type Firestore,
  type WriteBatch,
} from 'firebase/firestore';

import { USER_SCHEMA_VERSION } from '@/features/auth/profile';
import { ANNOUNCEMENT_SCHEMA_VERSION } from '@/features/announcements/model';
import { CLAIM_SCHEMA_VERSION } from '@/features/claims/model';
import { CLIENT_SCHEMA_VERSION } from '@/features/clients/model';
import { DEAL_SCHEMA_VERSION } from '@/features/deals/model';
import { TARGET_SCHEMA_VERSION, targetId } from '@/features/kpi/model';
import { directId, TEAM } from '@/features/chat/logic';
import { CHAT_SCHEMA_VERSION } from '@/features/chat/model';
import { activityDocId } from '@/features/history/logic';
import { assignedText, describeChanges, typeLabels, type ActivityAction, type ItemFields } from '@/features/items/logic';
import {
  ACTIVITY_SCHEMA_VERSION,
  COMMENT_SCHEMA_VERSION,
  ITEM_SCHEMA_VERSION,
  NOTICE_SCHEMA_VERSION,
  REMINDER_SCHEMA_VERSION,
  type NoticeKind,
} from '@/features/items/model';
import { generateJoinCode, ORG_DEFAULTS } from '@/features/organisation/logic';
import { ORG_SCHEMA_VERSION } from '@/features/organisation/model';
import {
  ACTIVITY,
  ANNOUNCEMENTS,
  CHANNELS,
  CLAIMS,
  CLIENTS,
  COMMENTS,
  DEALS,
  ITEMS,
  JOIN_CODES,
  JOIN_REQUESTS,
  KPI_TARGETS,
  MEMBERS,
  MESSAGES,
  NOTICES,
  NOTIFY_SETTINGS,
  ORGS,
  READS,
  REMINDERS,
  USERNAMES,
  USERS,
} from '@/lib/collections';
import { monthOf, shiftMonth } from '@/lib/month';

import { acceptersOf, DEMO_EMAIL_DOMAIN, fillDemoLogins, isSafeDemoEmail, newClaimFields, newDealFields, newGoals, newItemFields, rankValue, type Uids } from './demo/build';
import {
  DEMO_ANNOUNCEMENTS,
  DEMO_CHANGES,
  DEMO_CHATS,
  DEMO_CLAIMS,
  DEMO_CLIENTS,
  DEMO_COMMENTS,
  DEMO_COMMISSION_RATE,
  DEMO_DEALS,
  DEMO_ITEMS,
  DEMO_ORG_NAME,
  DEMO_PEOPLE,
  DEMO_TARGETS,
  DEMO_RANKS,
  DEMO_REMINDERS,
  type DemoPerson,
  type PersonKey,
} from './demo/data';

const ENV_FILE = '.env';
const BATCH_SIZE = 400;
const TIME_ZONE = ORG_DEFAULTS.timeZone;

type Session = { person: DemoPerson; uid: string; email: string; db: Firestore };
type Sessions = Record<PersonKey, Session>;
type Saved = { ref: string; fields: ItemFields; by: PersonKey };

class SeedError extends Error {}

function say(text: string) {
  process.stdout.write(`${text}\n`);
}

function newPassword(): string {
  return randomBytes(12).toString('base64url');
}

function prepareEnv(emulated: boolean) {
  if (emulated) {
    const { env } = fillDemoLogins('', () => 'local-emulator-only');
    for (const line of env.split('\n').filter(Boolean)) {
      const at = line.indexOf('=');
      process.env[line.slice(0, at)] = line.slice(at + 1);
    }
    return;
  }
  if (!existsSync(ENV_FILE)) throw new SeedError('No .env file found. Run this from the Mobile App folder.');
  const { env, added } = fillDemoLogins(readFileSync(ENV_FILE, 'utf8'), newPassword);
  if (added.length > 0) {
    writeFileSync(ENV_FILE, env);
    say(`Filled in ${added.length} empty demo values in .env.`);
  }
  process.loadEnvFile(ENV_FILE);
}

function loginOf(key: PersonKey): { email: string; password: string } {
  const env = process.env;
  if (key === 'head') return { email: env.EXPO_PUBLIC_DEMO_HEAD_EMAIL ?? '', password: env.EXPO_PUBLIC_DEMO_HEAD_PASSWORD ?? '' };
  if (key === 'sales') return { email: env.EXPO_PUBLIC_DEMO_SALES_EMAIL ?? '', password: env.EXPO_PUBLIC_DEMO_SALES_PASSWORD ?? '' };
  return { email: `${key}@${DEMO_EMAIL_DOMAIN}`, password: env.DEMO_TEAM_PASSWORD ?? '' };
}

function checkLogins() {
  for (const { key } of DEMO_PEOPLE) {
    const { email, password } = loginOf(key);
    if (!isSafeDemoEmail(email)) {
      throw new SeedError(
        `The demo email for "${key}" is not a made-up address. Use one that ends in .example, such as ${key}@${DEMO_EMAIL_DOMAIN}, so this script can never touch a real account.`,
      );
    }
    if (password.trim().length < 6) throw new SeedError(`The demo password for "${key}" is missing or too short in .env.`);
  }
}

function firebaseOptions(emulated: boolean) {
  if (emulated) return { apiKey: 'local', projectId: process.env.GCLOUD_PROJECT ?? 'demo-kitadesk' };
  const env = process.env;
  const options = {
    apiKey: env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim(),
    authDomain: env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim(),
    projectId: env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim(),
    appId: env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim(),
  };
  if (!options.apiKey || !options.projectId || !options.appId) throw new SeedError('The Firebase values in .env are not filled in.');
  return options;
}

async function openSession(person: DemoPerson, emulated: boolean): Promise<Session> {
  const app = initializeApp(firebaseOptions(emulated), person.key);
  const auth = getAuth(app);
  const db = getFirestore(app);
  if (emulated) {
    connectAuthEmulator(auth, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`, { disableWarnings: true });
    const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '').split(':');
    connectFirestoreEmulator(db, host, Number(port));
  }
  const { email, password } = loginOf(person.key);
  try {
    const { user } = await signInWithEmailAndPassword(auth, email, password);
    return { person, uid: user.uid, email, db };
  } catch (error) {
    const code = error instanceof FirebaseError ? error.code : '';
    if (code !== 'auth/invalid-credential' && code !== 'auth/user-not-found') throw error;
  }
  try {
    const { user } = await createUserWithEmailAndPassword(auth, email, password);
    say(`Created the demo account for ${person.fullName}.`);
    return { person, uid: user.uid, email, db };
  } catch (error) {
    if (error instanceof FirebaseError && error.code === 'auth/email-already-in-use') {
      throw new SeedError(
        `Someone changed the password of the demo account ${email}. In the Firebase console open Authentication > Users, delete the five ${DEMO_EMAIL_DOMAIN} accounts, then run this again.`,
      );
    }
    throw error;
  }
}

function personFields(person: DemoPerson, username: string) {
  return { fullName: person.fullName, username, jobTitle: person.jobTitle, jobTitleOther: null };
}

async function freeUsername({ db, uid, person }: Session): Promise<string> {
  for (let n = 1; n <= 9; n += 1) {
    const name = n === 1 ? person.username : `${person.username}${n}`;
    const snap = await getDoc(doc(db, USERNAMES, name));
    if (!snap.exists() || snap.data().uid === uid) return name;
  }
  throw new SeedError(`No free username for ${person.fullName}.`);
}

async function restoreProfile(session: Session): Promise<void> {
  const { db, uid, email, person } = session;
  const username = await freeUsername(session);
  const userRef = doc(db, USERS, uid);
  const nameRef = doc(db, USERNAMES, username);
  await runTransaction(db, async (tx) => {
    const user = await tx.get(userRef);
    const reserved = await tx.get(nameRef);
    const orgId = user.exists() ? (user.data().orgId as string | null) : null;
    const memberRef = orgId ? doc(db, ORGS, orgId, MEMBERS, uid) : null;
    const member = memberRef ? await tx.get(memberRef) : null;
    const details = personFields(person, username);
    if (!reserved.exists()) tx.set(nameRef, { uid, createdAt: serverTimestamp() });
    if (!user.exists()) {
      tx.set(userRef, {
        ...details,
        email,
        orgId: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        schemaVersion: USER_SCHEMA_VERSION,
      });
      return;
    }
    tx.update(userRef, { ...details, photo: null, updatedAt: serverTimestamp() });
    if (user.data().username !== username) tx.delete(doc(db, USERNAMES, user.data().username));
    if (memberRef && member?.exists()) tx.update(memberRef, { ...details, photo: null });
  });
}

async function userOf({ db, uid }: Session): Promise<Record<string, unknown>> {
  return (await getDoc(doc(db, USERS, uid))).data() ?? {};
}

function orgFields() {
  return {
    name: DEMO_ORG_NAME,
    timeZone: ORG_DEFAULTS.timeZone,
    currency: ORG_DEFAULTS.currency,
    workingHours: { ...ORG_DEFAULTS.workingHours, days: [...ORG_DEFAULTS.workingHours.days] },
    salesVisibility: 'team',
    commissionRate: DEMO_COMMISSION_RATE,
    leaderboard: false,
    updatedAt: serverTimestamp(),
  };
}

function newCode(): string {
  return generateJoinCode((count) => randomBytes(count));
}

function codeFields(orgId: string) {
  return { orgId, orgName: DEMO_ORG_NAME, createdAt: serverTimestamp(), schemaVersion: ORG_SCHEMA_VERSION };
}

async function restoreOrganisation(head: Session): Promise<string> {
  const { db, uid } = head;
  const user = await userOf(head);
  const code = newCode();
  const batch = writeBatch(db);
  if (typeof user.orgId === 'string') {
    const orgRef = doc(db, ORGS, user.orgId);
    const org = (await getDoc(orgRef)).data();
    if (org?.ownerUid !== uid) throw new SeedError('The demo Owner belongs to another organisation. Nothing was changed there.');
    batch.set(doc(db, JOIN_CODES, code), codeFields(user.orgId));
    batch.update(orgRef, { ...orgFields(), joinCode: code });
    batch.delete(doc(db, JOIN_CODES, org.joinCode));
    await batch.commit();
    return user.orgId;
  }
  const orgRef = doc(collection(db, ORGS));
  batch.set(orgRef, { ...orgFields(), ownerUid: uid, joinCode: code, createdAt: serverTimestamp(), schemaVersion: ORG_SCHEMA_VERSION });
  batch.set(doc(db, JOIN_CODES, code), codeFields(orgRef.id));
  batch.set(doc(orgRef, MEMBERS, uid), {
    ...personFields(head.person, user.username as string),
    permission: 'owner',
    joinedAt: serverTimestamp(),
    schemaVersion: ORG_SCHEMA_VERSION,
  });
  batch.update(doc(db, USERS, uid), { orgId: orgRef.id, pendingOrgId: null, updatedAt: serverTimestamp() });
  await batch.commit();
  say('Created the demo organisation.');
  return orgRef.id;
}

async function removeOutsiders(head: Session, orgId: string, team: Set<string>): Promise<void> {
  const org = doc(head.db, ORGS, orgId);
  const [members, requests] = await Promise.all([getDocs(collection(org, MEMBERS)), getDocs(collection(org, JOIN_REQUESTS))]);
  const outsiders = members.docs.filter((d) => !team.has(d.id));
  const batch = writeBatch(head.db);
  outsiders.forEach((d) => batch.delete(d.ref));
  requests.docs.filter((d) => !team.has(d.id)).forEach((d) => batch.delete(d.ref));
  await batch.commit();
  if (outsiders.length > 0) say(`Removed ${outsiders.length} people who are not part of the demo team.`);
}

async function restoreMember(head: Session, session: Session, orgId: string): Promise<void> {
  const { db, uid, person } = session;
  const memberRef = doc(head.db, ORGS, orgId, MEMBERS, uid);
  const requestRef = doc(head.db, ORGS, orgId, JOIN_REQUESTS, uid);
  let user = await userOf(session);
  const member = await getDoc(memberRef);

  if (!member.exists()) {
    const old = await getDoc(requestRef);
    if (old.exists()) await writeBatch(head.db).delete(requestRef).commit();
    if (user.orgId != null || user.pendingOrgId != null) {
      await writeBatch(db).update(doc(db, USERS, uid), { orgId: null, pendingOrgId: null, updatedAt: serverTimestamp() }).commit();
      user = await userOf(session);
    }
    const code = (await getDoc(doc(head.db, ORGS, orgId))).data()?.joinCode as string;
    const details = personFields(person, user.username as string);
    await writeBatch(db)
      .set(doc(db, ORGS, orgId, JOIN_REQUESTS, uid), {
        ...details,
        code,
        orgName: DEMO_ORG_NAME,
        status: 'pending',
        decidedBy: null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        schemaVersion: ORG_SCHEMA_VERSION,
      })
      .update(doc(db, USERS, uid), { pendingOrgId: orgId, updatedAt: serverTimestamp() })
      .commit();
    await writeBatch(head.db)
      .set(memberRef, { ...details, permission: 'member', joinedAt: serverTimestamp(), schemaVersion: ORG_SCHEMA_VERSION })
      .update(requestRef, { status: 'approved', decidedBy: head.uid, updatedAt: serverTimestamp() })
      .commit();
  }
  if (user.orgId !== orgId) {
    await writeBatch(db).update(doc(db, USERS, uid), { orgId, pendingOrgId: null, updatedAt: serverTimestamp() }).commit();
  }
  if ((member.data()?.permission ?? 'member') !== person.permission) {
    await writeBatch(head.db).update(memberRef, { permission: person.permission }).commit();
  }
}

async function deleteAll(db: Firestore, refs: DocumentReference[]): Promise<void> {
  for (let i = 0; i < refs.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    refs.slice(i, i + BATCH_SIZE).forEach((ref) => batch.delete(ref));
    await batch.commit();
  }
}

async function clearMine({ db, uid }: Session, orgId: string): Promise<number> {
  const org = doc(db, ORGS, orgId);
  const [items, notices, reminders] = await Promise.all([
    getDocs(query(collection(org, ITEMS), where('viewerUids', 'array-contains', uid))),
    getDocs(query(collection(org, NOTICES), where('toUid', '==', uid))),
    getDocs(collection(db, USERS, uid, REMINDERS)),
  ]);
  const mine = items.docs.filter((d) => d.data().createdBy === uid);
  await deleteAll(db, [...mine, ...notices.docs, ...reminders.docs].map((d) => d.ref).concat(doc(org, NOTIFY_SETTINGS, uid)));
  return mine.length;
}

function addActivity(batch: WriteBatch, db: Firestore, orgId: string, actorUid: string, saved: Saved, action: ActivityAction, summary: string) {
  const { fields, ref } = saved;
  batch.set(doc(db, ORGS, orgId, ACTIVITY, activityDocId(Date.now())), {
    actorUid,
    action,
    itemId: ref,
    itemType: fields.type,
    itemTitle: fields.title,
    assigneeUids: fields.assigneeUids,
    visibility: fields.visibility,
    viewerUids: fields.viewerUids,
    summary,
    createdAt: serverTimestamp(),
    schemaVersion: ACTIVITY_SCHEMA_VERSION,
  });
}

function addNotice(
  batch: WriteBatch,
  db: Firestore,
  orgId: string,
  notice: { kind: NoticeKind; toUid: string; fromUid: string; saved: Saved; text: string },
) {
  batch.set(doc(db, ORGS, orgId, NOTICES, activityDocId(Date.now())), {
    kind: notice.kind,
    toUid: notice.toUid,
    fromUid: notice.fromUid,
    itemId: notice.saved.ref,
    itemTitle: notice.saved.fields.title,
    text: notice.text,
    read: false,
    createdAt: serverTimestamp(),
    schemaVersion: NOTICE_SCHEMA_VERSION,
  });
}

async function restoreSales(sessions: Sessions, orgId: string, uids: Uids, now: number): Promise<Map<string, string>> {
  const { db: headDb } = sessions.head;
  const old = await Promise.all([CLIENTS, DEALS, KPI_TARGETS, CLAIMS].map((name) => getDocs(collection(headDb, ORGS, orgId, name))));
  await deleteAll(headDb, old.flatMap((snap) => snap.docs.map((d) => d.ref)));
  const stampOf = (uid: string) => ({ createdBy: uid, updatedBy: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), demo: true });
  const ids = new Map<string, string>();
  for (const { by, name, company, phone, email, notes } of DEMO_CLIENTS) {
    const { db, uid } = sessions[by];
    const ref = doc(db, ORGS, orgId, CLIENTS, activityDocId(Date.now()));
    ids.set(phone, ref.id);
    await writeBatch(db)
      .set(ref, { name, company, phone, email: email ?? null, notes: notes ?? '', ...stampOf(uid), schemaVersion: CLIENT_SCHEMA_VERSION })
      .commit();
  }
  for (const deal of DEMO_DEALS) {
    const { db, uid } = sessions[deal.by];
    const fields = newDealFields(deal, uids, now, TIME_ZONE, ids.get(deal.phone) ?? null);
    await writeBatch(db)
      .set(doc(db, ORGS, orgId, DEALS, activityDocId(Date.now())), {
        ...fields,
        closedAt: typeof fields.closedAt === 'number' ? Timestamp.fromMillis(fields.closedAt) : null,
        sortOrder: 0,
        ...stampOf(uid),
        schemaVersion: DEAL_SCHEMA_VERSION,
      })
      .commit();
  }
  for (const { who, month: offset, goals, proposed } of DEMO_TARGETS) {
    const { db, uid } = proposed ? sessions[who] : sessions.head;
    const month = shiftMonth(monthOf(now, TIME_ZONE), offset);
    const numbers = newGoals(goals);
    await writeBatch(db)
      .set(doc(db, ORGS, orgId, KPI_TARGETS, targetId(uids[who], month)), {
        uid: uids[who],
        month,
        targets: proposed ? null : numbers,
        proposal: proposed ? numbers : null,
        updatedBy: uid,
        updatedAt: serverTimestamp(),
        schemaVersion: TARGET_SCHEMA_VERSION,
      })
      .commit();
  }
  for (const claim of DEMO_CLAIMS) {
    const { db, uid } = sessions[claim.by];
    const ref = doc(db, ORGS, orgId, CLAIMS, activityDocId(Date.now()));
    await writeBatch(db)
      .set(ref, {
        ...newClaimFields(claim, now, TIME_ZONE, ids.get(claim.phone ?? '') ?? null),
        uid,
        status: 'submitted',
        decidedBy: null,
        decidedAt: null,
        reason: null,
        updatedBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        demo: true,
        schemaVersion: CLAIM_SCHEMA_VERSION,
      })
      .commit();
    if (claim.status === 'submitted') continue;
    const boss = sessions.head.uid;
    await writeBatch(headDb)
      .update(doc(headDb, ORGS, orgId, CLAIMS, ref.id), {
        status: claim.status,
        reason: claim.reason ?? null,
        decidedBy: boss,
        decidedAt: serverTimestamp(),
        updatedBy: boss,
        updatedAt: serverTimestamp(),
      })
      .commit();
  }
  return ids;
}

async function addItems(sessions: Sessions, orgId: string, uids: Uids, now: number, clientIds: Map<string, string>): Promise<Map<string, Saved>> {
  const saved = new Map<string, Saved>();
  for (const item of DEMO_ITEMS) {
    const { db, uid } = sessions[item.by];
    const fields = newItemFields(item, uids, now, TIME_ZONE, clientIds.get(item.phone ?? '') ?? null);
    const ref = doc(db, ORGS, orgId, ITEMS, activityDocId(Date.now()));
    const entry = { ref: ref.id, fields, by: item.by };
    const batch = writeBatch(db);
    batch.set(ref, {
      ...fields,
      startAt: Timestamp.fromMillis(fields.startAt),
      endAt: fields.endAt == null ? null : Timestamp.fromMillis(fields.endAt),
      demo: true,
      createdBy: uid,
      updatedBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      schemaVersion: ITEM_SCHEMA_VERSION,
    });
    addActivity(batch, db, orgId, uid, entry, 'create', `Created ${typeLabels[item.type].toLowerCase()}`);
    for (const key of item.waiting ?? []) {
      addNotice(batch, db, orgId, { kind: 'assigned', toUid: uids[key], fromUid: uid, saved: entry, text: assignedText(item.type, key === item.pic) });
    }
    await batch.commit();
    saved.set(item.key, entry);
  }
  return saved;
}

function savedItem(saved: Map<string, Saved>, key: string): Saved {
  const entry = saved.get(key);
  if (!entry) throw new SeedError(`The demo data mentions an unknown item "${key}".`);
  return entry;
}

async function acceptItems(sessions: Sessions, orgId: string, saved: Map<string, Saved>): Promise<void> {
  for (const item of DEMO_ITEMS) {
    const entry = savedItem(saved, item.key);
    for (const key of acceptersOf(item)) {
      const { db, uid } = sessions[key];
      const ref = doc(db, ORGS, orgId, ITEMS, entry.ref);
      const stamp = { updatedBy: uid, updatedAt: serverTimestamp() };
      entry.fields.acceptedUids = [...entry.fields.acceptedUids, uid];
      await writeBatch(db).update(ref, { acceptedUids: entry.fields.acceptedUids, ...stamp }).commit();
      if (!item.ticked?.includes(key)) continue;
      entry.fields.doneUids = [...entry.fields.doneUids, uid];
      await writeBatch(db).update(ref, { doneUids: entry.fields.doneUids, ...stamp }).commit();
    }
  }
}

async function rankItems(sessions: Sessions, orgId: string, saved: Map<string, Saved>): Promise<void> {
  for (const [key, order] of Object.entries(DEMO_RANKS) as [PersonKey, readonly string[]][]) {
    const { db, uid } = sessions[key];
    const batch = writeBatch(db);
    order.forEach((itemKey, position) => {
      batch.update(doc(db, ORGS, orgId, ITEMS, savedItem(saved, itemKey).ref), {
        [`rankBy.${uid}`]: rankValue(position),
        updatedBy: uid,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  }
}

async function changeItems(sessions: Sessions, orgId: string, saved: Map<string, Saved>): Promise<void> {
  const nameOf = (uid: string) => Object.values(sessions).find((s) => s.uid === uid)?.person.fullName ?? '';
  for (const { item, by, ...patch } of DEMO_CHANGES) {
    const { db, uid } = sessions[by];
    const entry = savedItem(saved, item);
    const after = { ...entry.fields, ...patch };
    const { action, summary } = describeChanges(entry.fields, after, nameOf, TIME_ZONE);
    entry.fields = after;
    const batch = writeBatch(db);
    batch.update(doc(db, ORGS, orgId, ITEMS, entry.ref), { ...patch, updatedBy: uid, updatedAt: serverTimestamp() });
    addActivity(batch, db, orgId, uid, entry, action, summary);
    await batch.commit();
  }
}

async function addComments(sessions: Sessions, orgId: string, uids: Uids, saved: Map<string, Saved>): Promise<void> {
  for (const comment of DEMO_COMMENTS) {
    const { db, uid } = sessions[comment.by];
    const entry = savedItem(saved, comment.item);
    const mentions = (comment.mentions ?? []).map((key) => uids[key]);
    const batch = writeBatch(db);
    batch.set(doc(collection(db, ORGS, orgId, ITEMS, entry.ref, COMMENTS)), {
      authorUid: uid,
      text: comment.text,
      kind: 'comment',
      mentions,
      edited: false,
      deleted: false,
      createdAt: serverTimestamp(),
      editedAt: null,
      schemaVersion: COMMENT_SCHEMA_VERSION,
    });
    for (const toUid of mentions) addNotice(batch, db, orgId, { kind: 'mention', toUid, fromUid: uid, saved: entry, text: comment.text });
    await batch.commit();
  }
}

async function addReminders(sessions: Sessions, orgId: string, saved: Map<string, Saved>): Promise<void> {
  for (const [key, list] of Object.entries(DEMO_REMINDERS) as [PersonKey, { item: string; offsets: number[] }[]][]) {
    const { db, uid } = sessions[key];
    const batch = writeBatch(db);
    for (const { item, offsets } of list) {
      batch.set(doc(db, USERS, uid, REMINDERS, savedItem(saved, item).ref), {
        orgId,
        offsets,
        updatedAt: serverTimestamp(),
        schemaVersion: REMINDER_SCHEMA_VERSION,
      });
    }
    await batch.commit();
  }
}

async function clearLeftBehind(head: Session, orgId: string, team: Set<string>): Promise<void> {
  const snap = await getDocs(query(collection(head.db, ORGS, orgId, ITEMS), where('visibility', '==', 'team')));
  const left = snap.docs.filter((d) => !team.has(d.data().createdBy));
  if (left.length === 0) return;
  try {
    await deleteAll(head.db, left.map((d) => d.ref));
    say(`Cleared ${left.length} items made by people outside the demo team.`);
  } catch (error) {
    if (!(error instanceof FirebaseError) || error.code !== 'permission-denied') throw error;
    say(`Note: ${left.length} items made by other people are still there. Publish the latest Firestore rules to let the demo Owner clear them.`);
  }
}

async function clearChat(sessions: Sessions, orgId: string): Promise<void> {
  const channelsOf = ({ db }: Session) => collection(db, ORGS, orgId, CHANNELS);
  await Promise.all(Object.values(sessions).map((s) => deleteAll(s.db, [doc(channelsOf(s), TEAM, READS, s.uid)])));
  for (const session of Object.values(sessions)) {
    const mine = await getDocs(query(channelsOf(session), where('memberUids', 'array-contains', session.uid)));
    for (const channel of mine.docs) {
      await deleteAll(session.db, (await getDocs(collection(channel.ref, MESSAGES))).docs.map((d) => d.ref));
      await deleteAll(session.db, [channel.ref]);
    }
  }
  const team = doc(channelsOf(sessions.head), TEAM);
  await deleteAll(sessions.head.db, (await getDocs(collection(team, MESSAGES))).docs.map((d) => d.ref));
  if ((await getDoc(team)).exists()) await deleteAll(sessions.head.db, [team]);
}

async function readChat({ db, uid }: Session, orgId: string, channelId: string, count: number): Promise<void> {
  const channel = doc(db, ORGS, orgId, CHANNELS, channelId);
  const read = { count, at: serverTimestamp() };
  const batch = writeBatch(db);
  if (channelId === TEAM) batch.set(doc(channel, READS, uid), read);
  else batch.update(channel, { [`reads.${uid}`]: read });
  await batch.commit();
}

async function addChat(sessions: Sessions, orgId: string, uids: Uids): Promise<void> {
  for (const { between, messages, readBy } of DEMO_CHATS) {
    const team = between === 'team';
    const channelId = team ? TEAM : directId(uids[between[0]], uids[between[1]]);
    let count = 0;
    for (const { by, text, mentions = [] } of messages) {
      const { db, uid } = sessions[by];
      const channel = doc(db, ORGS, orgId, CHANNELS, channelId);
      const message = doc(collection(channel, MESSAGES));
      const batch = writeBatch(db);
      batch.set(message, {
        authorUid: uid,
        text,
        mentions: mentions.map((key) => uids[key]),
        edited: false,
        deleted: false,
        createdAt: serverTimestamp(),
        editedAt: null,
        schemaVersion: CHAT_SCHEMA_VERSION,
      });
      count += 1;
      batch.set(
        channel,
        {
          kind: team ? 'team' : 'dm',
          memberUids: team ? [] : [uids[between[0]], uids[between[1]]].sort(),
          count,
          lastText: text,
          lastAuthorUid: uid,
          lastAt: serverTimestamp(),
          lastMessageId: message.id,
          schemaVersion: CHAT_SCHEMA_VERSION,
          ...(count === 1 ? { createdAt: serverTimestamp() } : {}),
        },
        { merge: true },
      );
      await batch.commit();
      await readChat(sessions[by], orgId, channelId, count);
    }
    for (const key of readBy) await readChat(sessions[key], orgId, channelId, count);
  }
}

async function restoreAnnouncements(sessions: Sessions, orgId: string): Promise<void> {
  const old = await getDocs(collection(sessions.head.db, ORGS, orgId, ANNOUNCEMENTS));
  await deleteAll(sessions.head.db, old.docs.map((d) => d.ref));
  for (const { by, title, text } of DEMO_ANNOUNCEMENTS) {
    const { db, uid } = sessions[by];
    await writeBatch(db)
      .set(doc(collection(db, ORGS, orgId, ANNOUNCEMENTS)), {
        authorUid: uid,
        title,
        text,
        createdAt: serverTimestamp(),
        editedAt: null,
        schemaVersion: ANNOUNCEMENT_SCHEMA_VERSION,
      })
      .commit();
  }
}

async function main(): Promise<void> {
  const emulated = Boolean(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST);
  if (!emulated && (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST)) {
    throw new SeedError('Set both emulator addresses, or neither.');
  }
  prepareEnv(emulated);
  checkLogins();
  say(emulated ? 'Using the local emulator.' : 'Resetting the demo organisation…');

  const opened: Session[] = [];
  try {
    for (const person of DEMO_PEOPLE) opened.push(await openSession(person, emulated));
    const sessions = Object.fromEntries(opened.map((s) => [s.person.key, s])) as Sessions;
    const uids = Object.fromEntries(opened.map((s) => [s.person.key, s.uid])) as Uids;
    const team = new Set(opened.map((s) => s.uid));

    for (const session of opened) await restoreProfile(session);
    const orgId = await restoreOrganisation(sessions.head);
    await removeOutsiders(sessions.head, orgId, team);
    for (const session of opened) if (session.person.key !== 'head') await restoreMember(sessions.head, session, orgId);

    let cleared = 0;
    for (const session of opened) cleared += await clearMine(session, orgId);
    say(`Cleared ${cleared} old demo items.`);
    await clearLeftBehind(sessions.head, orgId, team);

    const clientIds = await restoreSales(sessions, orgId, uids, Date.now());
    const saved = await addItems(sessions, orgId, uids, Date.now(), clientIds);
    await acceptItems(sessions, orgId, saved);
    await rankItems(sessions, orgId, saved);
    await changeItems(sessions, orgId, saved);
    await addComments(sessions, orgId, uids, saved);
    await addReminders(sessions, orgId, saved);
    await clearChat(sessions, orgId);
    await addChat(sessions, orgId, uids);
    await restoreAnnouncements(sessions, orgId);
    say(`Added ${saved.size} items for ${opened.length} people.`);

    say('Done. The demo is ready.');
  } finally {
    await Promise.all(opened.map((s) => terminate(s.db)));
  }
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    say(error instanceof SeedError ? error.message : `The demo could not be reset: ${error instanceof Error ? error.message : String(error)}`);
    process.exit(1);
  });
