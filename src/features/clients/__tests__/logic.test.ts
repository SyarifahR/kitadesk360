import type { Item } from '@/features/items/logic';

import { addedText, canChangeClient, cleanClient, EMPTY_CLIENT, findOldNames, findSimilar, searchClients, validateClient, type Client } from '../logic';
import { parseClient } from '../model';

const client = (id: string, name: string, extra: Partial<Client> = {}): Client => ({
  id,
  name,
  company: null,
  phone: null,
  email: null,
  notes: '',
  createdBy: 'u1',
  createdAt: 1,
  ...extra,
});

const visit = (id: string, clientName: string | null, extra: Partial<Item> = {}) =>
  ({
    id,
    clientName,
    clientPhone: null,
    clientId: null,
    startAt: 1,
    createdBy: 'u1',
    picUid: 'u1',
    acceptedUids: ['u1'],
    visibility: 'team',
    legacy: false,
    schemaVersion: 4,
    ...extra,
  }) as Item;

describe('client details', () => {
  it('needs a name and checks the rest', () => {
    expect(validateClient(EMPTY_CLIENT).name).toBeDefined();
    expect(validateClient({ ...EMPTY_CLIENT, name: 'Ali' })).toEqual({});
    expect(validateClient({ ...EMPTY_CLIENT, name: 'Ali', phone: 'call me', email: 'no' })).toMatchObject({ phone: expect.any(String), email: expect.any(String) });
    expect(validateClient({ ...EMPTY_CLIENT, name: 'Ali', phone: '+60 12-345 6789', email: 'ali@x.example' })).toEqual({});
    expect(validateClient({ ...EMPTY_CLIENT, name: 'Ali', phone: '(012) 345 6789' })).toEqual({});
    expect(validateClient({ ...EMPTY_CLIENT, name: 'Ali', phone: '(+60) 12-345 6789' })).toEqual({});
    expect(validateClient({ ...EMPTY_CLIENT, name: 'Ali', phone: '+ 60 12 345 6789' })).toEqual({});
    expect(validateClient({ ...EMPTY_CLIENT, name: 'Ali', phone: '--' }).phone).toBeTruthy();
  });

  it('cleans spaces and empty fields', () => {
    expect(cleanClient({ name: ' Ali ', company: ' ', phone: '', email: 'Ali@X.example', notes: ' a ' })).toEqual({
      name: 'Ali',
      company: null,
      phone: null,
      email: 'ali@x.example',
      notes: 'a',
    });
  });

  it('reads saved clients and skips broken ones', () => {
    expect(parseClient('c1', { name: 'Ali', createdBy: 'u1' })).toMatchObject({ id: 'c1', name: 'Ali', phone: null, notes: '' });
    expect(parseClient('c1', { name: '' })).toBeNull();
    expect(parseClient('c1', undefined)).toBeNull();
  });

  it('lets the person who added it, Leaders and the Owner change it', () => {
    expect(canChangeClient({ createdBy: 'u1' }, 'u1', 'member')).toBe(true);
    expect(canChangeClient({ createdBy: 'u1' }, 'u2', 'member')).toBe(false);
    expect(canChangeClient({ createdBy: 'u1' }, 'u2', 'manager')).toBe(true);
    expect(canChangeClient({ createdBy: 'u1' }, 'u2', 'owner')).toBe(true);
  });
});

describe('finding clients', () => {
  const list = [client('a', 'Encik Bayu', { company: 'Bayu Cafe', phone: '012-000 0101' }), client('b', 'Dr Melati', { email: 'hi@clinic.example' })];

  it('searches name, company, email and phone digits', () => {
    const ids = (text: string) => searchClients(list, text).map((c) => c.id);
    expect(ids('')).toEqual(['a', 'b']);
    expect(ids('CAFE')).toEqual(['a']);
    expect(ids('clinic')).toEqual(['b']);
    expect(ids('0000101')).toEqual(['a']);
    expect(ids('zzz')).toEqual([]);
  });

  it('spots the same person by phone in any format, or by name', () => {
    expect(findSimilar(list, { name: 'Bayu', phone: '+60120000101' })?.id).toBe('a');
    expect(findSimilar(list, { name: ' dr  melati', phone: null })?.id).toBe('b');
    expect(findSimilar(list, { name: 'Encik Bayu', phone: '019-999 9999' })).toBeNull();
    expect(findSimilar(list, { name: 'Dr Melati', phone: null }, 'b')).toBeNull();
    expect(findSimilar(list, { name: '', phone: '' })).toBeNull();
  });
});

describe('names in old appointments', () => {
  it('groups the same person and keeps different phones apart', () => {
    const found = findOldNames(
      [visit('1', 'Encik Bayu', { clientPhone: '012-000 0101' }), visit('2', 'encik  bayu'), visit('3', 'Encik Bayu', { clientPhone: '019-111 1111' })],
      [],
      'u1',
    );
    expect(found).toHaveLength(2);
    expect(found.map((f) => f.itemIds.length).sort()).toEqual([1, 2]);
  });

  it('skips items I cannot change, linked ones and old formats', () => {
    expect(
      findOldNames(
        [visit('1', 'A', { createdBy: 'u2', picUid: 'u2' }), visit('2', 'B', { clientId: 'c1' }), visit('3', null), visit('4', 'D', { schemaVersion: 3 })],
        [],
        'u1',
      ),
    ).toEqual([]);
  });

  it('marks names the team cannot see yet, and finds a client already in the list', () => {
    const [found] = findOldNames([visit('1', 'Dr Melati', { visibility: 'private' })], [client('b', 'Dr Melati')], 'u1');
    expect(found).toMatchObject({ hidden: true, match: { id: 'b' } });
    const [shared] = findOldNames([visit('1', 'X', { visibility: 'private' }), visit('2', 'X')], [], 'u1');
    expect(shared.hidden).toBe(false);
  });
});

it('says how many old names became clients and how many were linked', () => {
  const linked = { match: client('a', 'Encik Bayu') };
  expect(addedText([{ match: null }])).toBe('1 client added');
  expect(addedText([{ match: null }, linked, { match: null }])).toBe('2 clients added, 1 name linked');
  expect(addedText([linked, linked])).toBe('2 names linked');
});
