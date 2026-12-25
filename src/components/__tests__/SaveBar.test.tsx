import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { useState } from 'react';
import { Text } from 'react-native';

import { PrimaryButton, SaveBar, Screen } from '..';

function Form({ onSave }: { onSave: (count: number) => void }) {
  const [count, setCount] = useState(0);
  return (
    <>
      <PrimaryButton label="Change" onPress={() => setCount((c) => c + 1)} />
      <SaveBar>
        <Text>{`Changes: ${count}`}</Text>
        <PrimaryButton label="Save" onPress={() => onSave(count)} />
      </SaveBar>
    </>
  );
}

describe('SaveBar', () => {
  it('sits outside the scrolling part and always saves the latest values', async () => {
    const onSave = jest.fn();
    await render(
      <Screen>
        <Form onSave={onSave} />
      </Screen>,
    );
    expect(within(screen.getByTestId('screen-scroll')).queryByRole('button', { name: 'Save' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Change' }));
    const bar = within(screen.getByTestId('save-bar'));
    expect(bar.getByText('Changes: 1')).toBeTruthy();
    await fireEvent.press(bar.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(1);
  });

  it('shows no bar on pages without one, and goes away with its form', async () => {
    const view = await render(
      <Screen>
        <Form onSave={jest.fn()} />
      </Screen>,
    );
    await view.rerender(
      <Screen>
        <Text>Done</Text>
      </Screen>,
    );
    expect(screen.queryByTestId('save-bar')).toBeNull();
  });
});
