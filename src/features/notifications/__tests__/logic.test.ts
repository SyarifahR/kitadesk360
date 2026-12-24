import {
  buildPushMessages,
  commentRecipients,
  DEFAULT_SETTINGS,
  inBatches,
  isPushToken,
  isQuiet,
  parseNotifyRecord,
  staysSilent,
  wantsPush,
  withToken,
  type CommentChoice,
  type NotifySettings,
  type Outgoing,
} from '../logic';

const token = (name: string) => `ExponentPushToken[${name}]`;
const settings = (patch: Partial<NotifySettings> = {}): NotifySettings => ({ ...DEFAULT_SETTINGS, ...patch });
const comment: Outgoing = { kind: 'comment', topic: 'comment', toUid: 'u2', itemId: 'i1', itemTitle: 'Sales review', text: 'See you there' };

describe('saved choices', () => {
  it('starts with all comments and updates on, and no quiet hours', () => {
    const { settings: s, tokens } = parseNotifyRecord(undefined);
    expect(s).toEqual(DEFAULT_SETTINGS);
    expect(s.comments).toBe('all');
    expect(s.quietOn).toBe(false);
    expect(tokens).toEqual([]);
  });

  it('keeps what was saved and ignores anything broken', () => {
    const record = parseNotifyRecord({ comments: 'mentions', answers: false, quietStart: '25:99', tokens: ['junk', token('a')] });
    expect(record.settings).toEqual(settings({ comments: 'mentions', answers: false }));
    expect(record.tokens).toEqual([token('a')]);
  });

  it('remembers the five newest phones, each once', () => {
    const five = ['a', 'b', 'c', 'd', 'e'].map(token);
    expect(withToken(five, token('a'))).toBe(five);
    expect(withToken(five, token('f'))).toEqual(['b', 'c', 'd', 'e', 'f'].map(token));
    expect(isPushToken('ExponentPushToken[]')).toBe(false);
  });
});

describe('what reaches the phone', () => {
  it.each<[CommentChoice, boolean, boolean]>([
    ['all', true, true],
    ['mentions', false, true],
    ['off', false, false],
  ])('comments set to %s: comment %s, mention %s', (comments, plain, mention) => {
    expect(wantsPush(settings({ comments }), 'comment')).toBe(plain);
    expect(wantsPush(settings({ comments }), 'mention')).toBe(mention);
  });

  it('follows each work update switch on its own', () => {
    expect(wantsPush(settings({ assignments: false }), 'assignment')).toBe(false);
    expect(wantsPush(settings({ assignments: false }), 'answer')).toBe(true);
    expect(wantsPush(settings({ answers: false }), 'answer')).toBe(false);
    expect(wantsPush(settings({ timeChanges: false }), 'timeChange')).toBe(false);
  });

  it('stays quiet across midnight and within one day', () => {
    const night = settings({ quietOn: true, quietStart: '22:00', quietEnd: '07:00' });
    expect(['21:59', '22:00', '03:00', '06:59', '07:00'].map((t) => isQuiet(night, t))).toEqual([false, true, true, true, false]);
    const lunch = settings({ quietOn: true, quietStart: '12:00', quietEnd: '13:00' });
    expect(['11:59', '12:00', '13:00'].map((t) => isQuiet(lunch, t))).toEqual([false, true, false]);
    expect(isQuiet({ ...night, quietOn: false }, '23:00')).toBe(false);
    expect(isQuiet({ ...night, quietEnd: '22:00' }, '22:00')).toBe(false);
  });
});

describe('comment recipients', () => {
  const choices: Record<string, CommentChoice> = { u2: 'all', u3: 'mentions', u4: 'off', u5: 'all' };
  const choiceOf = (u: string) => choices[u] ?? 'all';

  it('tells everyone who wants all comments, but never the writer or anyone twice', () => {
    expect(commentRecipients(['u1', 'u2', 'u3', 'u4', 'u5', 'u2'], 'u1', ['u5'], [], choiceOf)).toEqual({ answers: [], comments: ['u2'] });
  });

  it('always tells the creator about feedback', () => {
    expect(commentRecipients(['u3', 'u2'], 'u2', [], ['u3'], choiceOf)).toEqual({ answers: ['u3'], comments: [] });
  });
});

describe('push messages', () => {
  const record = (patch: Partial<NotifySettings> = {}, tokens = [token('a')]) => () => ({ settings: settings(patch), tokens });

  it('sends one to each phone with the message', () => {
    const list = buildPushMessages([comment], record({}, [token('a'), token('b')]), 'Aisha', '10:00');
    expect(list.map((m) => m.to)).toEqual([token('a'), token('b')]);
    expect(list[0]).toMatchObject({
      title: 'Aisha commented on Sales review',
      body: 'See you there',
      channelId: 'comments',
      data: { itemId: 'i1', topic: 'comment' },
    });
  });

  it('leaves out names, titles and text when the person hides them', () => {
    const [message] = buildPushMessages([comment], record({ showText: false }), 'Aisha', '10:00');
    expect(JSON.stringify(message)).not.toMatch(/Aisha|Sales review|See you there/);
  });

  it('sends nothing in quiet hours, when turned off, or to unknown people', () => {
    expect(buildPushMessages([comment], record({ quietOn: true }), 'Aisha', '23:00')).toEqual([]);
    expect(buildPushMessages([comment], record({ comments: 'mentions' }), 'Aisha', '10:00')).toEqual([]);
    expect(buildPushMessages([comment], () => undefined, 'Aisha', '10:00')).toEqual([]);
  });

  it('splits long lists', () => {
    expect(inBatches([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(inBatches([], 2)).toEqual([]);
  });

  it('does not pop up for the comments already on screen', () => {
    expect(staysSilent({ itemId: 'i1', topic: 'comment' }, 'i1')).toBe(true);
    expect(staysSilent({ itemId: 'i1', topic: 'timeChange' }, 'i1')).toBe(false);
    expect(staysSilent({ itemId: 'i2', topic: 'comment' }, 'i1')).toBe(false);
    expect(staysSilent({ itemId: 'i1' }, 'i1')).toBe(false);
    expect(staysSilent(undefined, null)).toBe(false);
  });
});
