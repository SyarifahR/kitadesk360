import { validateEmail } from '@/features/auth/logic';
import { canEditItem, whatsappNumber, type Item } from '@/features/items/logic';
import type { Permission } from '@/features/organisation/logic';

export type Client = {
  id: string;
  name: string;
  company: string | null;
  phone: string | null;
  email: string | null;
  notes: string;
  createdBy: string;
  createdAt: number | null;
};

export type ClientDraft = { name: string; company: string; phone: string; email: string; notes: string };
export type ClientErrors = Partial<Record<keyof ClientDraft, string>>;
export type ClientFields = Pick<Client, 'name' | 'company' | 'phone' | 'email' | 'notes'>;

export const CLIENT_LIMIT = 500;
export const CLIENT_LIMITS = { name: 100, company: 100, phone: 30, email: 120, notes: 1000 } as const;
export const EMPTY_CLIENT: ClientDraft = { name: '', company: '', phone: '', email: '', notes: '' };
export const ADD_BATCH = 50;

const PHONE = /^(?=.*\d)\(?\+?[\d\s()-]+$/;

export function clientToDraft(client: Client): ClientDraft {
  return { name: client.name, company: client.company ?? '', phone: client.phone ?? '', email: client.email ?? '', notes: client.notes };
}

export function validateClient(draft: ClientDraft): ClientErrors {
  const errors: ClientErrors = {};
  const name = draft.name.trim();
  if (!name) errors.name = 'Enter the client’s name.';
  else if (name.length > CLIENT_LIMITS.name) errors.name = 'That name is too long.';
  if (draft.company.trim().length > CLIENT_LIMITS.company) errors.company = 'That company name is too long.';
  const phone = draft.phone.trim();
  if (phone.length > CLIENT_LIMITS.phone) errors.phone = 'That number is too long.';
  else if (phone && !PHONE.test(phone)) errors.phone = 'Use digits, spaces, + or - only.';
  const email = draft.email.trim();
  if (email.length > CLIENT_LIMITS.email) errors.email = 'That email is too long.';
  else if (email && validateEmail(email)) errors.email = 'Enter a valid email address.';
  if (draft.notes.trim().length > CLIENT_LIMITS.notes) errors.notes = `Keep notes under ${CLIENT_LIMITS.notes} characters.`;
  return errors;
}

export function cleanClient(draft: ClientDraft): ClientFields {
  return {
    name: draft.name.trim(),
    company: draft.company.trim() || null,
    phone: draft.phone.trim() || null,
    email: draft.email.trim().toLowerCase() || null,
    notes: draft.notes.trim(),
  };
}

export function canChangeClient(client: Pick<Client, 'createdBy'>, uid: string, permission: Permission | null): boolean {
  return client.createdBy === uid || permission === 'owner' || permission === 'manager';
}

export function nameKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function phoneKey(phone: string | null): string | null {
  return phone ? whatsappNumber(phone) : null;
}

export function sortClients(clients: Client[]): Client[] {
  return [...clients].sort((a, b) => a.name.localeCompare(b.name) || (a.company ?? '').localeCompare(b.company ?? ''));
}

export function searchClients(clients: Client[], text: string): Client[] {
  const wanted = nameKey(text);
  if (!wanted) return clients;
  const digits = text.replace(/\D/g, '');
  return clients.filter(
    (c) =>
      [c.name, c.company, c.email].some((v) => v != null && nameKey(v).includes(wanted)) ||
      (digits.length >= 3 && !!c.phone && c.phone.replace(/\D/g, '').includes(digits)),
  );
}

export function findSimilar(clients: Client[], person: { name: string; phone: string | null }, exceptId?: string): Client | null {
  const others = clients.filter((c) => c.id !== exceptId);
  const phone = phoneKey(person.phone);
  const byPhone = phone ? others.find((c) => phoneKey(c.phone) === phone) : undefined;
  if (byPhone) return byPhone;
  const name = nameKey(person.name);
  return (name && others.find((c) => nameKey(c.name) === name && (!phone || !c.phone))) || null;
}

export function addedText(found: Pick<FoundName, 'match'>[]): string {
  const linked = found.filter((f) => f.match).length;
  const added = found.length - linked;
  const parts = [added ? `${added} ${added === 1 ? 'client' : 'clients'} added` : null, linked ? `${linked} ${linked === 1 ? 'name' : 'names'} linked` : null];
  return parts.filter(Boolean).join(', ');
}

export function clientSubtitle(client: Pick<Client, 'company' | 'phone' | 'email'>): string {
  return [client.company, client.phone ?? client.email].filter(Boolean).join(' · ');
}

export type FoundName = {
  key: string;
  name: string;
  phone: string | null;
  itemIds: string[];
  hidden: boolean;
  match: Client | null;
};

export function findOldNames(items: Item[], clients: Client[], uid: string): FoundName[] {
  const found = new Map<string, FoundName>();
  const newestFirst = [...items].sort((a, b) => b.startAt - a.startAt);
  for (const item of newestFirst) {
    const name = item.clientName?.trim();
    if (!name || item.clientId || item.legacy || item.schemaVersion < 4 || !canEditItem(item, uid)) continue;
    const phone = item.clientPhone?.trim() || null;
    const known = [...found.values()].find(
      (f) => nameKey(f.name) === nameKey(name) && (!phone || !f.phone || phoneKey(f.phone) === phoneKey(phone)),
    );
    if (known) {
      known.itemIds.push(item.id);
      known.phone ??= phone;
      known.hidden &&= item.visibility !== 'team';
    } else {
      found.set(item.id, { key: item.id, name, phone, itemIds: [item.id], hidden: item.visibility !== 'team', match: null });
    }
  }
  return [...found.values()]
    .map((f) => ({ ...f, match: findSimilar(clients, f) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function countText(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
