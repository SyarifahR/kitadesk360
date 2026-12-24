import type { ItemType, Priority, ReminderOffset, ItemStatus, Visibility } from '@/features/items/logic';
import type { JobTitle } from '@/features/auth/logic';
import type { Permission } from '@/features/organisation/logic';

export const DEMO_ORG_NAME = 'Suria Office Solutions (Demo)';

export type PersonKey = 'head' | 'lead' | 'sales' | 'account' | 'growth';

export type DemoPerson = {
  key: PersonKey;
  fullName: string;
  username: string;
  jobTitle: JobTitle;
  permission: Permission;
};

export const DEMO_PEOPLE: readonly DemoPerson[] = [
  { key: 'head', fullName: 'Nadia Rahman', username: 'nadia_demo', jobTitle: 'Head of Sales', permission: 'owner' },
  { key: 'lead', fullName: 'Daniel Lim', username: 'daniel_demo', jobTitle: 'Sales Manager', permission: 'manager' },
  { key: 'sales', fullName: 'Aisyah Karim', username: 'aisyah_demo', jobTitle: 'Sales Executive', permission: 'member' },
  { key: 'account', fullName: 'Arjun Nair', username: 'arjun_demo', jobTitle: 'Account Manager', permission: 'member' },
  { key: 'growth', fullName: 'Tan Mei Ling', username: 'meiling_demo', jobTitle: 'Business Development Executive', permission: 'member' },
];

export type DemoItem = {
  key: string;
  type: ItemType;
  title: string;
  notes?: string;
  priority?: Priority;
  status?: ItemStatus;
  by: PersonKey;
  pic: PersonKey;
  with?: PersonKey[];
  waiting?: PersonKey[];
  ticked?: PersonKey[];
  day: number;
  start: string;
  minutes?: number;
  visibility?: Visibility;
  sharedWith?: PersonKey[];
  client?: string;
  phone?: string;
  location?: string;
};

export const DEMO_ITEMS: readonly DemoItem[] = [
  { key: 'kickoff', type: 'meeting', title: 'Quarter kick-off', by: 'head', pic: 'head', with: ['lead', 'sales', 'account', 'growth'], ticked: ['lead', 'sales'], status: 'done', day: -3, start: '10:00', minutes: 90, location: 'Meeting Room A' },
  { key: 'brochure', type: 'task', title: 'Print new product brochures', by: 'lead', pic: 'growth', status: 'done', day: -2, start: '16:00' },
  { key: 'bayu-demo', type: 'appointment', title: 'Product demo with Bayu Cafe', by: 'sales', pic: 'sales', status: 'done', day: -1, start: '11:00', minutes: 60, client: 'Encik Bayu', phone: '012-000 0101', location: 'Bangsar' },
  { key: 'site-photos', type: 'task', title: 'Send site photos to Delima Hotel', by: 'account', pic: 'account', status: 'cancelled', priority: 'low', day: -1, start: '15:00', notes: 'They found the photos on our website.' },

  { key: 'follow-kenanga', type: 'task', title: 'Follow up on the Kenanga quotation', by: 'sales', pic: 'sales', priority: 'high', day: -1, start: '17:00', notes: 'Sent last week. Ask if they need the delivery split into two trips.' },
  { key: 'expense-report', type: 'task', title: 'Submit last month\u2019s travel claims', by: 'lead', pic: 'account', priority: 'medium', day: -2, start: '12:00' },

  { key: 'standup', type: 'meeting', title: 'Morning sales huddle', by: 'lead', pic: 'lead', with: ['sales', 'account', 'growth'], day: 0, start: '09:15', minutes: 30, location: 'Meeting Room B' },
  { key: 'visit-melati', type: 'appointment', title: 'Site visit: Melati Clinic', by: 'lead', pic: 'sales', with: ['lead'], priority: 'high', day: 0, start: '14:30', minutes: 75, client: 'Dr Melati Hassan', phone: '012-000 0102', location: 'Petaling Jaya', notes: 'Measure the waiting area and take photos.\nParking is at the back of the building.' },
  { key: 'quote-melati', type: 'task', title: 'Prepare the Melati Clinic quotation', by: 'sales', pic: 'sales', priority: 'urgent', day: 0, start: '18:00' },
  { key: 'pipeline', type: 'task', title: 'Review the team pipeline', by: 'head', pic: 'head', priority: 'high', day: 0, start: '17:30' },
  { key: 'review-daniel', type: 'meeting', title: 'One-to-one with Daniel', by: 'head', pic: 'head', with: ['lead'], visibility: 'people', day: 0, start: '15:30', minutes: 45, location: 'Nadia\u2019s office' },

  { key: 'call-orkid', type: 'appointment', title: 'Call with Orkid Learning Centre', by: 'growth', pic: 'growth', with: ['sales'], day: 1, start: '10:30', minutes: 30, client: 'Puan Orkid', phone: '012-000 0103', location: 'Phone call' },
  { key: 'samples', type: 'task', title: 'Collect chair samples from the warehouse', by: 'lead', pic: 'sales', waiting: ['sales'], day: 1, start: '12:00', notes: 'Three colours: grey, navy and black.' },
  { key: 'delima', type: 'appointment', title: 'Contract renewal: Delima Hotel', by: 'head', pic: 'account', with: ['head'], priority: 'urgent', day: 1, start: '15:00', minutes: 90, client: 'Ms Priya', phone: '012-000 0104', location: 'Jalan Ampang' },
  { key: 'price-list', type: 'task', title: 'Update the price list', by: 'head', pic: 'lead', waiting: ['lead'], priority: 'high', day: 2, start: '17:00' },
  { key: 'training', type: 'meeting', title: 'Training: handling price objections', by: 'lead', pic: 'lead', with: ['sales', 'account', 'growth'], waiting: ['growth'], day: 2, start: '14:00', minutes: 120, location: 'Training Room' },
  { key: 'personal-dentist', type: 'task', title: 'Dentist, leave by 4 pm', by: 'sales', pic: 'sales', visibility: 'private', priority: 'low', day: 2, start: '16:00' },
  { key: 'melati-present', type: 'appointment', title: 'Present the quotation to Melati Clinic', by: 'sales', pic: 'sales', with: ['lead'], waiting: ['lead'], priority: 'high', day: 3, start: '11:00', minutes: 60, client: 'Dr Melati Hassan', phone: '012-000 0102', location: 'Petaling Jaya' },
  { key: 'leads-expo', type: 'task', title: 'Call the leads from the office expo', by: 'growth', pic: 'growth', priority: 'high', day: 3, start: '17:00', notes: '18 names. Start with the ones who asked for a catalogue.' },
  { key: 'forecast', type: 'meeting', title: 'Monthly forecast', by: 'head', pic: 'head', with: ['lead', 'account'], day: 4, start: '10:00', minutes: 60, location: 'Meeting Room A' },
  { key: 'joint-visit', type: 'appointment', title: 'Joint visit: Cempaka School', by: 'lead', pic: 'growth', with: ['sales'], waiting: ['sales'], day: 5, start: '09:30', minutes: 90, client: 'Cikgu Cempaka', phone: '012-000 0105', location: 'Shah Alam' },
  { key: 'case-study', type: 'task', title: 'Write the Delima Hotel case study', by: 'account', pic: 'account', day: 6, start: '17:00' },
  { key: 'target-plan', type: 'task', title: 'Draft next quarter\u2019s targets', by: 'head', pic: 'head', visibility: 'private', priority: 'medium', day: 6, start: '16:00' },
  { key: 'teratai', type: 'appointment', title: 'First meeting: Teratai Co-working', by: 'sales', pic: 'sales', day: 7, start: '15:00', minutes: 60, client: 'Encik Hafiz', phone: '012-000 0106', location: 'Mont Kiara' },
  { key: 'supplier', type: 'meeting', title: 'Supplier meeting: delivery times', by: 'lead', pic: 'lead', with: ['account'], day: 8, start: '11:00', minutes: 60, location: 'Online' },
  { key: 'team-lunch', type: 'meeting', title: 'Team lunch', by: 'head', pic: 'head', with: ['lead', 'sales', 'account', 'growth'], priority: 'low', day: 9, start: '12:30', minutes: 90, location: 'Kampung Baru' },
];

export const DEMO_RANKS: Partial<Record<PersonKey, readonly string[]>> = {
  head: ['pipeline', 'delima', 'forecast'],
  sales: ['quote-melati', 'visit-melati', 'follow-kenanga', 'melati-present'],
};

export type DemoChange = { item: string; by: PersonKey; status?: ItemStatus; priority?: Priority };

export const DEMO_CHANGES: readonly DemoChange[] = [
  { item: 'leads-expo', by: 'growth', status: 'in_progress' },
  { item: 'delima', by: 'account', status: 'in_progress' },
  { item: 'case-study', by: 'account', priority: 'low' },
  { item: 'pipeline', by: 'head', status: 'in_progress' },
  { item: 'quote-melati', by: 'sales', status: 'in_progress' },
  { item: 'teratai', by: 'sales', priority: 'high' },
];

export type DemoComment = { item: string; by: PersonKey; text: string; mentions?: PersonKey[] };

export const DEMO_COMMENTS: readonly DemoComment[] = [
  { item: 'visit-melati', by: 'lead', text: '@aisyah_demo please bring the fabric samples too.', mentions: ['sales'] },
  { item: 'visit-melati', by: 'sales', text: 'Will do. I have the grey and navy ones in the car.' },
  { item: 'delima', by: 'account', text: '@nadia_demo they asked for a two-year price. Can we offer 5%?', mentions: ['head'] },
  { item: 'delima', by: 'head', text: 'Yes, up to 5% if they sign this month.' },
  { item: 'samples', by: 'sales', text: 'Is the warehouse open during lunch?' },
];

export type DemoPost = { by: PersonKey; title: string; text: string };

export const DEMO_ANNOUNCEMENTS: readonly DemoPost[] = [
  {
    by: 'lead',
    title: 'Update your items by 5 PM',
    text: 'Mark finished work as done and move anything that changed. It keeps the team dashboard correct for the Friday review.',
  },
  {
    by: 'head',
    title: 'New chair catalogue is ready',
    text: 'The new ergonomic range is in the showroom. Ask Daniel for the price list before you quote a client.',
  },
];

export type DemoMessage = { by: PersonKey; text: string; mentions?: PersonKey[] };

export type DemoChat = { between: readonly [PersonKey, PersonKey] | 'team'; messages: readonly DemoMessage[]; readBy: readonly PersonKey[] };

export const DEMO_CHATS: readonly DemoChat[] = [
  {
    between: 'team',
    messages: [
      { by: 'head', text: 'Good morning everyone. Great work closing the last few quotations.' },
      { by: 'growth', text: 'Thank you! Two new cafe leads came in through Instagram.' },
      { by: 'account', text: 'I can take the one in Subang. It is close to my client visit.' },
      { by: 'lead', text: 'Perfect. @aisyah_demo can you take the other one?', mentions: ['sales'] },
    ],
    readBy: ['account', 'growth'],
  },
  {
    between: ['head', 'sales'],
    messages: [
      { by: 'sales', text: 'Hi Nadia, the clinic asked if we can deliver before the end of the month.' },
      { by: 'head', text: 'Yes, if they confirm this week.' },
      { by: 'sales', text: 'Noted, I will let them know today.' },
    ],
    readBy: [],
  },
  {
    between: ['lead', 'sales'],
    messages: [{ by: 'lead', text: 'Do you need the van for your client visit?' }],
    readBy: [],
  },
];

export const DEMO_REMINDERS: Partial<Record<PersonKey, readonly { item: string; offsets: ReminderOffset[] }[]>> = {
  head: [
    { item: 'delima', offsets: [60] },
    { item: 'forecast', offsets: [30] },
  ],
  sales: [
    { item: 'visit-melati', offsets: [60] },
    { item: 'call-orkid', offsets: [10] },
    { item: 'melati-present', offsets: [30, 1440] },
  ],
};
