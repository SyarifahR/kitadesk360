import type { Href } from 'expo-router';

import { itemLink, LATEST_COMMENT } from '@/features/items/logic';
import type { NoticeKind } from '@/features/items/model';

export const NOTIFY_SCHEMA_VERSION = 1;
export const MAX_DEVICES = 5;
export const PUSH_BATCH = 100;

export const COMMENT_CHOICES = ['all', 'mentions', 'off'] as const;
export type CommentChoice = (typeof COMMENT_CHOICES)[number];

export type NotifySettings = {
  comments: CommentChoice;
  assignments: boolean;
  answers: boolean;
  timeChanges: boolean;
  direct: CommentChoice;
  teamChat: CommentChoice;
  announcements: boolean;
  showText: boolean;
  quietOn: boolean;
  quietStart: string;
  quietEnd: string;
};

export type NotifyRecord = { settings: NotifySettings; tokens: string[] };

export type NotifyTopic = 'mention' | 'comment' | 'assignment' | 'answer' | 'timeChange';

export type Outgoing = {
  kind: NoticeKind;
  topic: NotifyTopic;
  toUid: string;
  itemId: string;
  itemTitle: string;
  text: string;
  commentId?: string;
};

export type BroadcastTopic = 'direct' | 'teamChat' | 'announcement' | 'claimSent' | 'claimAnswer';

export type Broadcast = {
  topic: BroadcastTopic;
  toUids: string[];
  mentions: string[];
  title: string;
  text: string;
  chat?: string;
  claim?: string;
};

export type PushMessage = {
  to: string;
  title: string;
  body: string;
  sound: 'default';
  priority: 'high';
  channelId: string;
  data: { itemId: string; topic: NotifyTopic; commentId?: string } | { topic: BroadcastTopic; chat?: string; claim?: string };
};

export const DEFAULT_SETTINGS: NotifySettings = {
  comments: 'all',
  assignments: true,
  answers: true,
  timeChanges: true,
  direct: 'all',
  teamChat: 'all',
  announcements: true,
  showText: true,
  quietOn: false,
  quietStart: '22:00',
  quietEnd: '07:00',
};

export const noticeVerbs: Record<NoticeKind, string> = {
  assigned: 'asked you to take on',
  accepted: 'accepted',
  declined: 'declined',
  comment: 'commented on',
  rescheduled: 'changed the time of',
  mention: 'mentioned you in',
};

const hiddenBodies: Record<NotifyTopic, string> = {
  mention: 'Someone mentioned you in a comment.',
  comment: 'You have a new comment.',
  assignment: 'You have a new request.',
  answer: 'Someone answered your request.',
  timeChange: 'The time of an item changed.',
};

const PREVIEW_LENGTH = 160;
const DOC_ID = /^[A-Za-z0-9_-]{1,128}$/;

export const COMMENTS_CHANNEL = 'comments';
export const CHAT_CHANNEL = 'chat';
export const NEWS_CHANNEL = 'announcements';
export const UPDATES_CHANNEL = 'updates';

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const TOKEN = /^ExponentPushToken\[[A-Za-z0-9_-]{1,100}\]$/;

function flag(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function choice(value: unknown): CommentChoice {
  return COMMENT_CHOICES.find((c) => c === value) ?? 'all';
}

function time(value: unknown, fallback: string): string {
  return typeof value === 'string' && TIME.test(value) ? value : fallback;
}

export function isPushToken(value: unknown): value is string {
  return typeof value === 'string' && TOKEN.test(value);
}

export function parseNotifyRecord(data: Record<string, unknown> | undefined): NotifyRecord {
  const d = data ?? {};
  const base = DEFAULT_SETTINGS;
  return {
    settings: {
      comments: choice(d.comments),
      assignments: flag(d.assignments, base.assignments),
      answers: flag(d.answers, base.answers),
      timeChanges: flag(d.timeChanges, base.timeChanges),
      direct: choice(d.direct),
      teamChat: choice(d.teamChat),
      announcements: flag(d.announcements, base.announcements),
      showText: flag(d.showText, base.showText),
      quietOn: flag(d.quietOn, base.quietOn),
      quietStart: time(d.quietStart, base.quietStart),
      quietEnd: time(d.quietEnd, base.quietEnd),
    },
    tokens: Array.isArray(d.tokens) ? d.tokens.filter(isPushToken).slice(0, MAX_DEVICES) : [],
  };
}

export function withToken(tokens: string[], token: string): string[] {
  return tokens.includes(token) ? tokens : [...tokens, token].slice(-MAX_DEVICES);
}

export function isQuiet(settings: NotifySettings, clock: string): boolean {
  const { quietOn, quietStart, quietEnd } = settings;
  if (!quietOn || quietStart === quietEnd) return false;
  if (quietStart < quietEnd) return clock >= quietStart && clock < quietEnd;
  return clock >= quietStart || clock < quietEnd;
}

export function wantsPush(settings: NotifySettings, topic: NotifyTopic): boolean {
  if (topic === 'comment') return settings.comments === 'all';
  if (topic === 'mention') return settings.comments !== 'off';
  if (topic === 'assignment') return settings.assignments;
  if (topic === 'answer') return settings.answers;
  return settings.timeChanges;
}

export function commentRecipients(
  involved: string[],
  actorUid: string,
  mentions: string[],
  answers: string[],
  choiceOf: (uid: string) => CommentChoice,
): { answers: string[]; comments: string[] } {
  const others = [...new Set(involved)].filter((u) => u !== actorUid && !mentions.includes(u));
  return {
    answers: others.filter((u) => answers.includes(u)),
    comments: others.filter((u) => !answers.includes(u) && choiceOf(u) === 'all'),
  };
}

export function buildPushMessages(
  outgoing: Outgoing[],
  recordOf: (uid: string) => NotifyRecord | undefined,
  sender: string,
  clock: string,
): PushMessage[] {
  return outgoing.flatMap((o) => {
    const record = recordOf(o.toUid);
    if (!record || !wantsPush(record.settings, o.topic) || isQuiet(record.settings, clock)) return [];
    const { showText } = record.settings;
    const channelId = o.topic === 'comment' || o.topic === 'mention' ? COMMENTS_CHANNEL : UPDATES_CHANNEL;
    return record.tokens.map((to) => ({
      to,
      title: showText ? `${sender} ${noticeVerbs[o.kind]} ${o.itemTitle}` : 'KitaDesk360',
      body: showText ? o.text : hiddenBodies[o.topic],
      sound: 'default' as const,
      priority: 'high' as const,
      channelId,
      data: { itemId: o.itemId, topic: o.topic, ...(o.commentId ? { commentId: o.commentId } : {}) },
    }));
  });
}

export function wantsBroadcast(settings: NotifySettings, topic: BroadcastTopic, mentioned: boolean): boolean {
  if (topic === 'announcement') return settings.announcements;
  if (topic === 'claimSent') return settings.assignments;
  if (topic === 'claimAnswer') return settings.answers;
  return settings[topic] === 'all' || (settings[topic] === 'mentions' && mentioned);
}

function preview(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  return line.length > PREVIEW_LENGTH ? `${line.slice(0, PREVIEW_LENGTH - 1).trimEnd()}…` : line;
}

function broadcastTitle({ topic, title }: Broadcast, sender: string, mentioned: boolean): string {
  if (topic === 'announcement') return `Announcement: ${title}`;
  if (topic === 'claimSent' || topic === 'claimAnswer') return `${sender} ${title}`;
  if (topic === 'direct') return sender;
  return mentioned ? `${sender} mentioned you in ${title}` : `${sender} in ${title}`;
}

function hiddenBroadcast(topic: BroadcastTopic, mentioned: boolean): string {
  if (topic === 'announcement') return 'There is a new announcement.';
  if (topic === 'claimSent') return 'There is a new claim to approve.';
  if (topic === 'claimAnswer') return 'Someone answered your claim.';
  if (topic === 'direct') return 'You have a new message.';
  return mentioned ? 'Someone mentioned you in the team channel.' : 'There is a new message in the team channel.';
}

const broadcastChannels: Record<BroadcastTopic, string> = {
  direct: CHAT_CHANNEL,
  teamChat: CHAT_CHANNEL,
  announcement: NEWS_CHANNEL,
  claimSent: UPDATES_CHANNEL,
  claimAnswer: UPDATES_CHANNEL,
};

export function buildBroadcast(
  broadcast: Broadcast,
  recordOf: (uid: string) => NotifyRecord | undefined,
  sender: string,
  clock: string,
): PushMessage[] {
  const { topic, chat, claim } = broadcast;
  return [...new Set(broadcast.toUids)].flatMap((uid) => {
    const record = recordOf(uid);
    const mentioned = broadcast.mentions.includes(uid);
    if (!record || !wantsBroadcast(record.settings, topic, mentioned) || isQuiet(record.settings, clock)) return [];
    const { showText } = record.settings;
    return record.tokens.map((to) => ({
      to,
      title: showText ? broadcastTitle(broadcast, sender, mentioned) : 'KitaDesk360',
      body: showText ? preview(broadcast.text) : hiddenBroadcast(topic, mentioned),
      sound: 'default' as const,
      priority: 'high' as const,
      channelId: broadcastChannels[topic],
      data: { topic, ...(chat ? { chat } : {}), ...(claim ? { claim } : {}) },
    }));
  });
}

export function inBatches<T>(list: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
}

export function openedFrom(data: unknown): { itemId: string; comment: string | null } | null {
  if (!data || typeof data !== 'object') return null;
  const { itemId, topic, commentId } = data as Record<string, unknown>;
  if (typeof itemId !== 'string' || !itemId) return null;
  if (typeof commentId === 'string' && commentId) return { itemId, comment: commentId };
  return { itemId, comment: topic === 'comment' || topic === 'mention' ? LATEST_COMMENT : null };
}

export function linkFrom(data: unknown): Href | null {
  if (!data || typeof data !== 'object') return null;
  const { chat, claim, topic } = data as Record<string, unknown>;
  if (topic === 'announcement') return '/announcements';
  if (topic === 'direct' || topic === 'teamChat') {
    return typeof chat === 'string' && DOC_ID.test(chat) ? { pathname: '/chat/[id]', params: { id: chat } } : '/chat';
  }
  if (topic === 'claimSent' || topic === 'claimAnswer') {
    return typeof claim === 'string' && DOC_ID.test(claim) ? { pathname: '/claim/[id]', params: { id: claim } } : { pathname: '/sales', params: { section: 'claims' } };
  }
  const target = openedFrom(data);
  return target ? itemLink(target.itemId, target.comment) : null;
}

export function staysSilent(data: unknown, openItemId: string | null, openChat: string | null = null): boolean {
  if (!data || typeof data !== 'object') return false;
  const { itemId, topic, chat } = data as Record<string, unknown>;
  if (openChat && chat === openChat) return true;
  return openItemId !== null && itemId === openItemId && (topic === 'comment' || topic === 'mention');
}
