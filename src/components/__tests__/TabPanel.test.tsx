import { act, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Text } from 'react-native';

import { useGrowing } from '@/lib/useGrowing';

import { TabPanel } from '../TabPanel';

const mounted = jest.fn();
const drawn = jest.fn();

function Page({ name, note }: { name: string; note: string }) {
  useEffect(() => {
    mounted(name);
  }, [name]);
  drawn(`${name} ${note}`);
  return <Text>{`${name} ${note}`}</Text>;
}

function Tabs({ open, note }: { open: 'A' | 'B'; note: string }) {
  return (
    <>
      <TabPanel active={open === 'A'}>
        <Page name="A" note={note} />
      </TabPanel>
      <TabPanel active={open === 'B'}>
        <Page name="B" note={note} />
      </TabPanel>
    </>
  );
}

beforeEach(() => {
  mounted.mockClear();
  drawn.mockClear();
});

it('builds a tab the first time it is opened and never again', async () => {
  await render(<Tabs open="A" note="1" />);
  expect(mounted.mock.calls).toEqual([['A']]);
  await screen.rerender(<Tabs open="B" note="1" />);
  await screen.rerender(<Tabs open="A" note="1" />);
  await screen.rerender(<Tabs open="B" note="1" />);
  expect(mounted.mock.calls).toEqual([['A'], ['B']]);
});

it('shows only the open tab, and brings a hidden one up to date when it opens', async () => {
  await render(<Tabs open="A" note="1" />);
  await screen.rerender(<Tabs open="B" note="1" />);
  expect(screen.queryByText('A 1')).toBeNull();
  drawn.mockClear();
  await screen.rerender(<Tabs open="B" note="2" />);
  expect(screen.getByText('B 2')).toBeTruthy();
  expect(drawn).not.toHaveBeenCalledWith('A 2');
  await screen.rerender(<Tabs open="A" note="2" />);
  expect(screen.getByText('A 2')).toBeTruthy();
});

function Rows({ total }: { total: number }) {
  return <Text>{`limit ${useGrowing(total)}`}</Text>;
}

it('adds rows of a long list a few at a time until all are there', async () => {
  jest.useFakeTimers();
  await render(<Rows total={25} />);
  expect(screen.getByText('limit 10')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(32));
  expect(screen.getByText('limit 20')).toBeTruthy();
  await act(async () => jest.advanceTimersByTime(500));
  expect(screen.getByText('limit 30')).toBeTruthy();
  jest.useRealTimers();
});
