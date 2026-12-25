import { claimToDraft, validateClaim } from '@/features/claims/logic';
import { parseItem } from '@/features/items/model';
import { ITEM_LIMITS } from '@/features/items/logic';
import { sortByRank } from '@/features/items/ranking';

import { acceptersOf, assigneesOf, fillDemoLogins, isSafeDemoEmail, newClaimFields, newDealFields, newGoals, newItemFields, rankValue, workdayKey, type Uids } from '../build';
import { DEMO_ANNOUNCEMENTS, DEMO_CHANGES, DEMO_CHATS, DEMO_CLAIMS, DEMO_CLIENTS, DEMO_COMMENTS, DEMO_DEALS, DEMO_ITEMS, DEMO_ORG_NAME, DEMO_PEOPLE, DEMO_RANKS, DEMO_REMINDERS, DEMO_TARGETS, type PersonKey } from '../data';

const KL = 'Asia/Kuala_Lumpur';
const NOW = new Date('2026-12-23T08:00:00+08:00').getTime();
const uids: Uids = { head: 'u-head', lead: 'u-lead', sales: 'u-sales', account: 'u-account', growth: 'u-growth' };
const role = (key: PersonKey) => DEMO_PEOPLE.find((p) => p.key === key)!.permission;
const find = (key: string) => {
  const item = DEMO_ITEMS.find((i) => i.key === key);
  if (!item) throw new Error(`No demo item ${key}`);
  return item;
};

describe('demo team', () => {
  it('has one Owner, one Leader and three Members with valid usernames', () => {
    expect(DEMO_PEOPLE.map((p) => p.permission)).toEqual(['owner', 'manager', 'member', 'member', 'member']);
    for (const p of DEMO_PEOPLE) expect(p.username).toMatch(/^[a-z][a-z0-9_]{2,19}$/);
    expect(DEMO_ORG_NAME.length).toBeLessThanOrEqual(60);
  });
});

describe('demo clients and deals', () => {
  it('use made-up phone numbers and emails, and every deal and appointment has its client', () => {
    const phones = DEMO_CLIENTS.map((c) => c.phone);
    expect(new Set(phones).size).toBe(phones.length);
    for (const c of DEMO_CLIENTS) {
      expect(c.phone).toMatch(/^012-000 01\d\d$/);
      if (c.email) expect(c.email).toMatch(/\.example$/);
    }
    for (const d of DEMO_DEALS) expect(phones).toContain(d.phone);
    for (const i of DEMO_ITEMS) if (i.phone) expect(DEMO_CLIENTS.find((c) => c.phone === i.phone)?.name).toBe(i.client);
  });

  it('close in the past, stay open in the future and count for the right person', () => {
    for (const d of DEMO_DEALS) {
      const fields = newDealFields(d, uids, NOW, KL, 'c1');
      const closed = d.stage === 'won' || d.stage === 'lost';
      expect(fields.ownerUid).toBe(uids[d.by]);
      expect(Number.isInteger(fields.value)).toBe(true);
      if (closed) expect(fields.closedAt).toBeLessThan(NOW);
      else expect(fields.closedAt).toBeNull();
      expect(fields.expectedOn === null).toBe(closed);
    }
  });
});

describe('demo targets', () => {
  it('are whole numbers, once per person and month, and a proposal never replaces set targets', () => {
    expect(new Set(DEMO_TARGETS.map((t) => `${t.who}${t.month}`)).size).toBe(DEMO_TARGETS.length);
    for (const t of DEMO_TARGETS) {
      for (const value of Object.values(newGoals(t.goals))) expect(Number.isInteger(value) && value >= 0).toBe(true);
      if (t.proposed) expect(t.month).toBe(1);
    }
    expect(newGoals(DEMO_TARGETS[0].goals).revenue).toBe(1800000);
  });
});

describe('demo claims', () => {
  it('are valid, in the past, never the Owner’s, and rejected ones say why', () => {
    const today = workdayKey(NOW, 0, KL);
    for (const c of DEMO_CLAIMS) {
      const fields = newClaimFields(c, NOW, KL, null);
      expect(validateClaim({ ...claimToDraft({ ...fields, id: 'x', uid: 'u', status: c.status, decidedBy: null, decidedAt: null, reason: null, createdAt: null }) }, today)).toEqual({});
      expect(fields.day < today).toBe(true);
      expect(role(c.by)).not.toBe('owner');
      expect(!!c.reason).toBe(c.status === 'rejected');
      if (c.phone) expect(fields.clientName).toBeTruthy();
    }
  });
});

describe('demo items', () => {
  it('have unique keys and follow the database rules', () => {
    expect(new Set(DEMO_ITEMS.map((i) => i.key)).size).toBe(DEMO_ITEMS.length);
    for (const item of DEMO_ITEMS) {
      const fields = newItemFields(item, uids, NOW, KL);
      expect(fields.title.length).toBeLessThanOrEqual(ITEM_LIMITS.title);
      expect(fields.viewerUids).toEqual(expect.arrayContaining([...fields.assigneeUids, uids[item.by]]));
      if (role(item.by) === 'member') expect(item.pic).toBe(item.by);
      if (item.visibility === 'private') expect(fields.viewerUids).toEqual([uids[item.by]]);
      if (fields.endAt == null) expect(item.type).toBe('task');
      else expect(fields.endAt).toBeGreaterThan(fields.startAt);
      for (const p of [...(item.waiting ?? []), ...(item.ticked ?? [])]) expect(assigneesOf(item)).toContain(p);
      expect(parseItem('x', { ...fields, createdBy: uids[item.by], schemaVersion: 4 })).not.toBeNull();
    }
  });

  it('only uses phone numbers that nobody can have', () => {
    for (const item of DEMO_ITEMS) if (item.phone) expect(item.phone).toMatch(/^012-000 01\d\d$/);
  });

  it('gives both demo logins something today, something overdue in the team, and something to accept', () => {
    const today = DEMO_ITEMS.filter((i) => i.day === 0);
    for (const key of ['head', 'sales'] as const) expect(today.filter((i) => assigneesOf(i).includes(key)).length).toBeGreaterThanOrEqual(2);
    expect(DEMO_ITEMS.filter((i) => i.day < 0 && !i.status).length).toBeGreaterThanOrEqual(2);
    expect(DEMO_ITEMS.filter((i) => i.waiting?.includes('sales')).length).toBeGreaterThanOrEqual(2);
  });

  it('only lets the right people change, rank, comment on and be reminded of items', () => {
    const mayAct = (key: string, who: PersonKey) => {
      const item = find(key);
      return who === item.by ? assigneesOf(item).includes(who) : acceptersOf(item).includes(who);
    };
    for (const change of DEMO_CHANGES) {
      expect(mayAct(change.item, change.by)).toBe(true);
      expect(find(change.item).pic).toBe(change.by);
    }
    for (const [who, keys] of Object.entries(DEMO_RANKS)) for (const key of keys) expect(mayAct(key, who as PersonKey)).toBe(true);
    for (const c of DEMO_COMMENTS) {
      const involved = [find(c.item).by, ...assigneesOf(find(c.item))];
      expect(involved).toEqual(expect.arrayContaining([c.by, ...(c.mentions ?? [])]));
      for (const m of c.mentions ?? []) expect(c.text).toContain(`@${DEMO_PEOPLE.find((p) => p.key === m)!.username}`);
    }
    for (const [who, list] of Object.entries(DEMO_REMINDERS)) {
      for (const r of list) expect(assigneesOf(find(r.item))).toContain(who);
    }
  });

  it('ranks in the order given, ahead of everything unranked', () => {
    const base = { priority: 'urgent' as const, startAt: NOW };
    const list = [{ ...base, id: 'none', sortOrder: 0 }, { ...base, id: 'b', sortOrder: rankValue(1) }, { ...base, id: 'a', sortOrder: rankValue(0) }];
    expect(sortByRank(list).map((i) => i.id)).toEqual(['a', 'b', 'none']);
  });
});

describe('demo dates', () => {
  it('count working days and skip the weekend', () => {
    expect(workdayKey(NOW, 0, KL)).toBe('2026-12-23');
    expect(workdayKey(NOW, 2, KL)).toBe('2026-12-25');
    expect(workdayKey(NOW, 3, KL)).toBe('2026-12-28');
    expect(workdayKey(NOW, 9, KL)).toBe('2027-01-05');
    expect(workdayKey(NOW, -3, KL)).toBe('2026-12-18');
  });
});

describe('demo logins', () => {
  it('fills only what is empty and keeps every other line', () => {
    const before = 'EXPO_PUBLIC_FIREBASE_API_KEY=abc\r\nEXPO_PUBLIC_DEMO_HEAD_EMAIL=\r\nEXPO_PUBLIC_DEMO_HEAD_PASSWORD=mine\r\nEXPO_PUBLIC_DEMO_SALES_EMAIL=me@x.test\r\n';
    let n = 0;
    const { env, added } = fillDemoLogins(before, () => `pw${(n += 1)}`);
    expect(env).toBe(
      'EXPO_PUBLIC_FIREBASE_API_KEY=abc\r\nEXPO_PUBLIC_DEMO_HEAD_EMAIL=head@kitadesk.example\r\nEXPO_PUBLIC_DEMO_HEAD_PASSWORD=mine\r\nEXPO_PUBLIC_DEMO_SALES_EMAIL=me@x.test\r\nEXPO_PUBLIC_DEMO_SALES_PASSWORD=pw1\r\nDEMO_TEAM_PASSWORD=pw2\r\n',
    );
    expect(added).toEqual(['EXPO_PUBLIC_DEMO_HEAD_EMAIL', 'EXPO_PUBLIC_DEMO_SALES_PASSWORD', 'DEMO_TEAM_PASSWORD']);
    expect(fillDemoLogins(env, () => 'x')).toEqual({ env, added: [] });
  });

  it('refuses any address that could belong to a real person', () => {
    expect(isSafeDemoEmail('head@kitadesk.example')).toBe(true);
    expect(isSafeDemoEmail('head@demo.test')).toBe(true);
    for (const email of ['someone@gmail.com', 'a@example.com.my', 'a@myexample', 'a@notexample']) expect(isSafeDemoEmail(email)).toBe(false);
  });
});

describe('demo chat and announcements', () => {
  it('only has announcements from the Owner and Leaders, within the limits', () => {
    for (const { by, title, text } of DEMO_ANNOUNCEMENTS) {
      expect(role(by)).not.toBe('member');
      expect(title.length).toBeLessThanOrEqual(100);
      expect(text.length).toBeLessThanOrEqual(2000);
    }
  });

  it('only has messages from people in the conversation, and mentions that match', () => {
    for (const { between, messages } of DEMO_CHATS) {
      for (const { by, text, mentions = [] } of messages) {
        if (between !== 'team') expect(between).toContain(by);
        for (const key of mentions) expect(text).toContain(`@${DEMO_PEOPLE.find((p) => p.key === key)!.username}`);
      }
    }
  });
});
