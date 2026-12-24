import { format } from 'date-fns';

import { dayLabel, zoned } from '@/features/items/logic';
import type { Permission } from '@/features/organisation/logic';

export const TITLE_LIMIT = 100;
export const TEXT_LIMIT = 2000;
export const PAGE_SIZE = 10;
export const HOME_POSTS = 5;
export const FLIP_MS = 6000;
const HOME_DAYS = 14;
const DAY_MS = 86_400_000;

export type Announcement = {
  id: string;
  authorUid: string;
  title: string;
  text: string;
  createdAt: number | null;
  edited: boolean;
};

export type Reader = { uid: string; readAt: number | null | undefined; joinedAt?: number | null };

export function canPost(permission: Permission | null | undefined): boolean {
  return permission === 'owner' || permission === 'manager';
}

export function canEditPost(post: Announcement, uid: string, permission: Permission | null | undefined): boolean {
  return canPost(permission) && post.authorUid === uid;
}

export function canDeletePost(post: Announcement, uid: string, permission: Permission | null | undefined): boolean {
  return permission === 'owner' || canEditPost(post, uid, permission);
}

export function isNew(post: Announcement, { uid, readAt, joinedAt }: Reader): boolean {
  if (readAt === undefined || post.authorUid === uid || post.createdAt === null) return false;
  if (joinedAt != null && post.createdAt < joinedAt) return false;
  return readAt === null || post.createdAt > readAt;
}

export function countNew(posts: Announcement[], reader: Reader): number {
  return posts.filter((p) => isNew(p, reader)).length;
}

export function homePosts(posts: Announcement[], reader: Reader, now: number): Announcement[] {
  return posts.filter((p) => isNew(p, reader) || (p.createdAt ?? now) > now - HOME_DAYS * DAY_MS).slice(0, HOME_POSTS);
}

export function nextPage(page: number, count: number): number {
  return page + 1 < count ? page + 1 : 0;
}

export function pageAt(x: number, width: number, count: number): number {
  if (width <= 0) return 0;
  return Math.max(0, Math.min(count - 1, Math.round(x / width)));
}

export function postedAt(post: Announcement, timeZone: string, now: number): string {
  const at = post.createdAt ?? now;
  return `${dayLabel(at, timeZone, now)}, ${format(zoned(at, timeZone), 'h:mm a')}`;
}

export function authorName(byUid: Map<string, { fullName: string }>, uid: string): string {
  return byUid.get(uid)?.fullName ?? (byUid.size > 0 ? 'Former member' : '');
}

export type PostErrors = { title?: string; text?: string };

export function validatePost(title: string, text: string): PostErrors {
  const errors: PostErrors = {};
  if (!title.trim()) errors.title = 'Give your announcement a title.';
  if (!text.trim()) errors.text = 'Write your announcement.';
  return errors;
}
