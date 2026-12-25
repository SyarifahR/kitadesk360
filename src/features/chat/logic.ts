import { dateKey, dayLabel } from '@/features/items/logic';
import { former } from '@/features/organisation/former';
import type { Member } from '@/features/organisation/model';

export const TEAM = 'team';
export const MESSAGE_LIMIT = 1000;
export const PAGE_SIZE = 40;

export type ChatRead = { count: number; at: number | null };

export type ChatChannel = {
  id: string;
  kind: 'team' | 'dm';
  memberUids: string[];
  count: number;
  lastText: string;
  lastAuthorUid: string;
  lastAt: number | null;
  createdAt: number | null;
  reads: Record<string, ChatRead>;
};

export type ChatMessage = {
  id: string;
  authorUid: string;
  text: string;
  mentions: string[];
  edited: boolean;
  deleted: boolean;
  createdAt: number | null;
};

export type Conversation = { key: string; channel: ChatChannel | null; unread: number };

export type ThreadRow =
  | { type: 'message'; key: string; message: ChatMessage; first: boolean }
  | { type: 'day'; key: string; label: string }
  | { type: 'new'; key: string };

export function directId(a: string, b: string): string {
  return `dm_${[a, b].sort().join('_')}`;
}

export function channelIdOf(key: string, uid: string): string {
  return key === TEAM ? TEAM : directId(key, uid);
}

export function otherUid(channel: Pick<ChatChannel, 'memberUids'>, uid: string): string | null {
  return channel.memberUids.find((u) => u !== uid) ?? null;
}

export function joinedLater(channel: Pick<ChatChannel, 'createdAt'>, joinedAt: number | null | undefined): boolean {
  return joinedAt != null && channel.createdAt != null && joinedAt > channel.createdAt;
}

export function unreadOf(channel: ChatChannel | null, read: ChatRead | null, uid: string, joinedAt?: number | null): number {
  if (!channel || channel.lastAuthorUid === uid) return 0;
  if (!read) return channel.kind === 'team' && joinedLater(channel, joinedAt) ? 0 : channel.count;
  return Math.max(0, channel.count - read.count);
}

export function badgeText(count: number): string {
  return count > 99 ? '99+' : String(count);
}

export function previewOf(channel: ChatChannel, uid: string, byUid: Map<string, Pick<Member, 'fullName'>>): string {
  const text = channel.lastText ? channel.lastText.replace(/\s+/g, ' ') : 'Message deleted';
  if (channel.lastAuthorUid === uid) return `You: ${text}`;
  if (channel.kind === 'dm') return text;
  const name = byUid.get(channel.lastAuthorUid)?.fullName.split(' ')[0] ?? former(byUid, 'Former member');
  return `${name}: ${text}`;
}

export function directConversations(direct: ChatChannel[], uid: string): Conversation[] {
  return direct
    .flatMap((channel) => {
      const key = otherUid(channel, uid);
      return key ? [{ key, channel, unread: unreadOf(channel, channel.reads[uid] ?? null, uid) }] : [];
    })
    .sort((a, b) => (b.channel.lastAt ?? Infinity) - (a.channel.lastAt ?? Infinity));
}

export function peopleToMessage(members: Member[], direct: ChatChannel[], uid: string): Member[] {
  const known = new Set(direct.map((c) => otherUid(c, uid)));
  return members.filter((m) => m.uid !== uid && !known.has(m.uid));
}

export function mergeMessages(known: ChatMessage[], live: ChatMessage[]): ChatMessage[] {
  const liveIds = new Set(live.map((m) => m.id));
  const sent = known.filter((m) => m.createdAt !== null);
  if (sent.length > 0 && !sent.some((m) => liveIds.has(m.id))) return newestFirst(live);
  return newestFirst([...live, ...sent.filter((m) => !liveIds.has(m.id))]);
}

export function addOlder(known: ChatMessage[], older: ChatMessage[]): ChatMessage[] {
  const ids = new Set(known.map((m) => m.id));
  return newestFirst([...known, ...older.filter((m) => !ids.has(m.id))]);
}

function newestFirst(list: ChatMessage[]): ChatMessage[] {
  return [...list].sort((a, b) => (b.createdAt ?? Infinity) - (a.createdAt ?? Infinity) || 0);
}

export function threadRows(messages: ChatMessage[], newCount: number, timeZone: string, now: number): ThreadRow[] {
  const rows: ThreadRow[] = [];
  messages.forEach((message, index) => {
    const older = messages[index + 1];
    const at = message.createdAt ?? now;
    const day = dateKey(at, timeZone);
    const startsDay = !older || dateKey(older.createdAt ?? now, timeZone) !== day;
    const startsNew = index + 1 === newCount;
    rows.push({ type: 'message', key: message.id, message, first: startsDay || startsNew || older.authorUid !== message.authorUid });
    if (startsNew) rows.push({ type: 'new', key: 'new' });
    if (startsDay) {
      rows.push({ type: 'day', key: `day-${day}`, label: dayLabel(at, timeZone, now) });
    }
  });
  return rows;
}

export function newCountFrom(messages: ChatMessage[], opened: { newestId: string; unread: number } | null): number {
  if (!opened || opened.unread === 0) return 0;
  const index = messages.findIndex((m) => m.id === opened.newestId);
  return index < 0 ? 0 : index + opened.unread;
}

export function receiptOf(messages: ChatMessage[], uid: string, theirs: ChatRead | null, count: number): { id: string; label: 'Seen' | 'Sent' } | null {
  const latest = messages[0];
  if (!latest || latest.authorUid !== uid || latest.createdAt === null) return null;
  return { id: latest.id, label: theirs?.at != null && theirs.at >= latest.createdAt && theirs.count >= count ? 'Seen' : 'Sent' };
}
