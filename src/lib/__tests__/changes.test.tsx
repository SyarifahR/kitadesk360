import { act, renderHook } from '@testing-library/react-native';

import { changedFields, mergeDraft, useLiveDraft } from '../changes';

const deal = { name: 'Chairs', notes: '', value: '100', stage: 'lead', closedOn: '' };
const GROUPS = [['stage', 'closedOn']] as const;

it('finds only the fields that changed, and keeps linked fields together', () => {
  expect(changedFields(deal, { ...deal, notes: 'Call first' }, GROUPS)).toEqual({ notes: 'Call first' });
  expect(changedFields(deal, { ...deal, stage: 'won' }, GROUPS)).toEqual({ stage: 'won', closedOn: '' });
  expect(changedFields({ days: [1, 2] }, { days: [1, 2] })).toEqual({});
});

it('keeps what I typed and takes the rest from the latest version', () => {
  const latest = { ...deal, stage: 'won', closedOn: '2026-12-25', value: '999' };
  expect(mergeDraft(deal, { ...deal, notes: 'Call first' }, latest, GROUPS)).toEqual({ ...latest, notes: 'Call first' });
  expect(mergeDraft(deal, { ...deal, value: '120' }, latest, GROUPS)).toEqual({ ...latest, value: '120' });
});

it('follows changes other people save while the form is open', async () => {
  const { result, rerender } = await renderHook(({ source }: { source: typeof deal }) => useLiveDraft(source, () => source, (s) => s, GROUPS), {
    initialProps: { source: deal },
  });
  await act(async () => result.current[1]((d) => ({ ...d, notes: 'Call first' })));
  await rerender({ source: { ...deal, stage: 'won', closedOn: '2026-12-25' } });
  expect(result.current[0]).toEqual({ ...deal, notes: 'Call first', stage: 'won', closedOn: '2026-12-25' });
  await rerender({ source: { ...deal, stage: 'lost', closedOn: '2026-12-26' } });
  expect(result.current[0]).toEqual({ ...deal, notes: 'Call first', stage: 'lost', closedOn: '2026-12-26' });
});

it('keeps what I typed when a save is refused', async () => {
  const { result, rerender } = await renderHook(
    ({ source, saving }: { source: typeof deal; saving: boolean }) => useLiveDraft(source, () => source, (s) => s, GROUPS, saving),
    { initialProps: { source: deal, saving: false } },
  );
  await act(async () => result.current[1]((d) => ({ ...d, notes: 'Call first' })));
  await rerender({ source: { ...deal, notes: 'Call first' }, saving: true });
  await rerender({ source: { ...deal, value: '120' }, saving: true });
  await rerender({ source: { ...deal, value: '120' }, saving: false });
  expect(result.current[0]).toEqual({ ...deal, notes: 'Call first', value: '120' });
});
