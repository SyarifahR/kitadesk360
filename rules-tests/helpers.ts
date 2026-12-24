import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { after, before, beforeEach } from 'node:test';

import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, serverTimestamp, setDoc, setLogLevel, Timestamp, writeBatch, type Firestore } from 'firebase/firestore';

export const ORG = 'org1';
export const CODE = 'KD-7F3K9Q';
const RULES_FILE = process.env.KITADESK_RULES ?? 'rules-tests/kitadesk.rules';

const PEOPLE = ['owner', 'lead', 'mei', 'ali', 'siti', 'outsider', 'newcomer'];
const PERMISSIONS: Record<string, 'owner' | 'manager' | 'member'> = {
  owner: 'owner',
  lead: 'manager',
  mei: 'member',
  ali: 'member',
  siti: 'member',
};

export const now = serverTimestamp;
export const at = (iso: string) => Timestamp.fromDate(new Date(iso));
export const org = `kitadesk_orgs/${ORG}`;

function details(uid: string) {
  return { fullName: `Person ${uid}`, username: uid, jobTitle: 'Sales Executive', jobTitleOther: null };
}

export function user(uid: string, extra: object = {}) {
  return { ...details(uid), email: `${uid}@x.test`, orgId: null, createdAt: now(), updatedAt: now(), schemaVersion: 1, ...extra };
}

export function member(uid: string, permission: string) {
  return { ...details(uid), permission, joinedAt: now(), schemaVersion: 1 };
}

export function organisation(ownerUid: string, extra: object = {}) {
  return {
    name: 'Test Team',
    ownerUid,
    joinCode: CODE,
    timeZone: 'Asia/Kuala_Lumpur',
    currency: 'MYR',
    workingHours: { start: '09:00', end: '18:00', days: [1, 2, 3, 4, 5] },
    createdAt: now(),
    updatedAt: now(),
    schemaVersion: 1,
    ...extra,
  };
}

export function joinRequest(uid: string, extra: object = {}) {
  return {
    ...details(uid),
    code: CODE,
    orgName: 'Test Team',
    status: 'pending',
    decidedBy: null,
    createdAt: now(),
    updatedAt: now(),
    schemaVersion: 1,
    ...extra,
  };
}

type ItemInput = { createdBy: string; pic?: string; people?: string[]; accepted?: string[]; viewers?: string[]; [field: string]: unknown };

export function item({ createdBy, pic = createdBy, people = [], accepted, viewers = [], ...extra }: ItemInput) {
  const assigneeUids = [...new Set([pic, ...people])];
  return {
    type: 'task',
    title: 'Prepare quotation',
    notes: '',
    priority: 'medium',
    status: 'todo',
    startAt: at('2026-12-22T09:00:00+08:00'),
    endAt: null,
    picUid: pic,
    assigneeUids,
    visibility: 'team',
    viewerUids: [...new Set([createdBy, ...assigneeUids, ...viewers])],
    declinedUids: [],
    acceptedUids: accepted ?? (assigneeUids.includes(createdBy) ? [createdBy] : []),
    doneUids: [],
    rankBy: {},
    clientName: null,
    clientPhone: null,
    location: null,
    sortOrder: 0,
    createdBy,
    updatedBy: createdBy,
    createdAt: now(),
    updatedAt: now(),
    schemaVersion: 4,
    ...extra,
  };
}

type HistoryItem = Pick<ReturnType<typeof item>, 'type' | 'title' | 'assigneeUids' | 'visibility' | 'viewerUids'>;

export function activity(uid: string, itemId: string, of: HistoryItem, extra: object = {}) {
  return {
    actorUid: uid,
    action: 'edit',
    itemId,
    itemType: of.type,
    itemTitle: of.title,
    assigneeUids: of.assigneeUids,
    visibility: of.visibility,
    viewerUids: of.viewerUids,
    summary: 'Changed',
    createdAt: now(),
    schemaVersion: 2,
    ...extra,
  };
}

export function comment(uid: string, extra: object = {}) {
  return {
    authorUid: uid,
    text: 'Hello',
    kind: 'comment',
    mentions: [],
    edited: false,
    deleted: false,
    createdAt: now(),
    editedAt: null,
    schemaVersion: 2,
    ...extra,
  };
}

export function notice(fromUid: string, toUid: string, itemId: string, extra: object = {}) {
  return {
    kind: 'assigned',
    toUid,
    fromUid,
    itemId,
    itemTitle: 'Prepare quotation',
    text: 'Added you',
    read: false,
    createdAt: now(),
    schemaVersion: 1,
    ...extra,
  };
}

export function stamp(uid: string) {
  return { updatedBy: uid, updatedAt: now() };
}

type Suite = {
  as: (uid: string, email?: string) => Firestore;
  anonymous: () => Firestore;
  put: (path: string, data: object) => Promise<void>;
};

export function loadRules(name: string): Suite {
  let env: RulesTestEnvironment;
  const signedIn = new Map<string, Firestore>();

  const unrestricted = (work: (db: Firestore) => Promise<void>) =>
    env.withSecurityRulesDisabled((context) => work(context.firestore() as unknown as Firestore));

  before(async () => {
    setLogLevel('silent');
    assert.ok(existsSync(RULES_FILE), `Rules file not found: ${RULES_FILE}`);
    env = await initializeTestEnvironment({
      projectId: `demo-kd-${name}`,
      firestore: { rules: readFileSync(RULES_FILE, 'utf8'), host: '127.0.0.1', port: 8085 },
    });
  });

  beforeEach(async () => {
    await env.clearFirestore();
    await unrestricted(async (db) => {
      const batch = writeBatch(db);
      batch.set(doc(db, org), organisation('owner'));
      batch.set(doc(db, `kitadesk_joinCodes/${CODE}`), { orgId: ORG, orgName: 'Test Team', createdAt: now(), schemaVersion: 1 });
      for (const uid of PEOPLE) {
        const permission = PERMISSIONS[uid];
        batch.set(doc(db, `kitadesk_users/${uid}`), user(uid, { orgId: permission ? ORG : null }));
        batch.set(doc(db, `kitadesk_usernames/${uid}`), { uid, createdAt: now() });
        if (permission) batch.set(doc(db, `${org}/members/${uid}`), member(uid, permission));
      }
      await batch.commit();
    });
  });

  after(async () => {
    await env?.cleanup();
  });

  return {
    as: (uid, email = `${uid}@x.test`) => {
      const known = signedIn.get(email);
      if (known) return known;
      const db = env.authenticatedContext(uid, { email }).firestore() as unknown as Firestore;
      signedIn.set(email, db);
      return db;
    },
    anonymous: () => env.unauthenticatedContext().firestore() as unknown as Firestore,
    put: (path, data) => unrestricted((db) => setDoc(doc(db, path), data)),
  };
}

export { assertFails as denied, assertSucceeds as allowed };
