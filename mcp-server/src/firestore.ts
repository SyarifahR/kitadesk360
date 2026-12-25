import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  collection,
  connectFirestoreEmulator,
  doc,
  getDocFromServer,
  getDocsFromServer,
  getFirestore,
  limit,
  query,
  terminate,
  Timestamp,
  where,
  type Firestore,
  type QueryConstraint,
} from 'firebase/firestore';

import { OPEN_STAGES, type Deal } from '@/features/deals/logic';
import { parseDeal } from '@/features/deals/model';
import { OPEN_STATUSES, type Item } from '@/features/items/logic';
import { parseItem } from '@/features/items/model';
import type { Targets } from '@/features/kpi/logic';
import { parseTargets } from '@/features/kpi/model';
import { parseMember, parseOrganisation, type Member } from '@/features/organisation/model';
import { DEALS, ITEMS, KPI_TARGETS, MEMBERS, ORGS, USERS } from '@/lib/collections';
import { monthRange } from '@/lib/month';

import type { Config } from './config';
import { TeamError } from './errors';
import type { Source, Team } from './source';

const LIST_LIMIT = 500;
const MONTH_LIMIT = 1000;
const MEMBER_LIMIT = 200;
const KEEP_MS = 30_000;

type Row = { id: string; data: Record<string, unknown> };
type Session = { app: FirebaseApp; db: Firestore; uid: string };

async function signIn(config: Config): Promise<Session> {
  const app = initializeApp(config.firebase, 'kitadesk360-mcp');
  try {
    const auth = getAuth(app);
    const db = getFirestore(app);
    if (config.emulator) {
      connectAuthEmulator(auth, `http://${config.emulator.auth}`, { disableWarnings: true });
      connectFirestoreEmulator(db, config.emulator.host, config.emulator.port);
    }
    const { user } = await signInWithEmailAndPassword(auth, config.email, config.password);
    return { app, db, uid: user.uid };
  } catch (error) {
    await deleteApp(app).catch(() => undefined);
    throw error;
  }
}

function keep<T>(rows: Row[], parse: (id: string, data: Record<string, unknown>) => T | null): T[] {
  return rows.map(({ id, data }) => parse(id, data)).filter((found): found is NonNullable<typeof found> => found !== null);
}

export function openSource(getConfig: () => Config): Source & { close: () => Promise<void> } {
  let session: Promise<Session> | null = null;
  const recent = new Map<string, { at: number; value: Promise<unknown> }>();

  const connect = () => {
    session ??= Promise.resolve()
      .then(() => signIn(getConfig()))
      .catch((error: unknown) => {
        session = null;
        throw error;
      });
    return session;
  };

  const once = <T>(key: string, load: () => Promise<T>): Promise<T> => {
    const known = recent.get(key);
    if (known && Date.now() - known.at < KEEP_MS) return known.value as Promise<T>;
    const value = load();
    recent.set(key, { at: Date.now(), value });
    value.catch(() => recent.delete(key));
    return value;
  };

  const team = () =>
    once('team', async (): Promise<Team> => {
      const { db, uid } = await connect();
      const user = await getDocFromServer(doc(db, USERS, uid));
      const orgId: unknown = user.data()?.orgId;
      if (typeof orgId !== 'string') throw new TeamError('The demo account is not in an organisation. Run "npm run seed" in the app folder.');
      const [orgDoc, memberDocs] = await Promise.all([
        getDocFromServer(doc(db, ORGS, orgId)),
        getDocsFromServer(query(collection(db, ORGS, orgId, MEMBERS), limit(MEMBER_LIMIT))),
      ]);
      const org = parseOrganisation(orgId, orgDoc.data());
      const members = keep<Member>(memberDocs.docs.map((d) => ({ id: d.id, data: d.data() })), parseMember);
      const me = members.find((m) => m.uid === uid);
      if (!org || !me) throw new TeamError('The demo organisation could not be read. Run "npm run seed" in the app folder.');
      return { org, me, members };
    });

  const read = async (name: string, max: number, ...filters: QueryConstraint[]): Promise<Row[]> => {
    const [{ db }, { org }] = await Promise.all([connect(), team()]);
    const found = await getDocsFromServer(query(collection(db, ORGS, org.id, name), ...filters, limit(max)));
    return found.docs.map((d) => ({ id: d.id, data: d.data() }));
  };

  return {
    team,
    openItems: () =>
      once('items', async () => {
        const { uid } = await connect();
        const open = where('status', 'in', [...OPEN_STATUSES]);
        const lists = await Promise.all([
          read(ITEMS, LIST_LIMIT, where('visibility', '==', 'team'), open),
          read(ITEMS, LIST_LIMIT, where('viewerUids', 'array-contains', uid), open),
        ]);
        return [...new Map(keep<Item>(lists.flat(), parseItem).map((item) => [item.id, item])).values()];
      }),
    openDeals: () => once('deals', async () => keep<Deal>(await read(DEALS, LIST_LIMIT, where('stage', 'in', [...OPEN_STAGES])), parseDeal)),
    month: (month) =>
      once(`month ${month}`, async () => {
        const { org } = await team();
        const range = monthRange(month, org.timeZone);
        const start = Timestamp.fromMillis(range.start);
        const end = Timestamp.fromMillis(range.end);
        const within = (field: string) => [where(field, '>=', start), where(field, '<', end)];
        const [closed, created, done, targets] = await Promise.all([
          read(DEALS, LIST_LIMIT, ...within('closedAt')),
          read(DEALS, LIST_LIMIT, ...within('createdAt')),
          read(ITEMS, MONTH_LIMIT, where('visibility', '==', 'team'), where('status', '==', 'done'), ...within('startAt')),
          read(KPI_TARGETS, MEMBER_LIMIT, where('month', '==', month)),
        ]);
        return {
          closed: keep<Deal>(closed, parseDeal),
          created: keep<Deal>(created, parseDeal),
          done: keep<Item>(done, parseItem),
          targets: keep<Targets>(targets, (_, data) => parseTargets(data)),
        };
      }),
    close: async () => {
      const opened = await session?.catch(() => null);
      if (!opened) return;
      await terminate(opened.db);
      await deleteApp(opened.app);
    },
  };
}
