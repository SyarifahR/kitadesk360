import { act, render, screen } from '@testing-library/react-native';
import { Dimensions, Keyboard, ScrollView, TextInput, type KeyboardEvent } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from '../AppText';
import { Screen } from '../Screen';

describe('Screen and the keyboard', () => {
  it('scrolls a covered field above the keyboard and makes room under it', async () => {
    jest.useFakeTimers();
    const handlers: Record<string, (e: KeyboardEvent) => void> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation((name, handler) => {
      handlers[name] = handler as (e: KeyboardEvent) => void;
      return { remove: jest.fn() } as unknown as ReturnType<typeof Keyboard.addListener>;
    });
    const scrollTo = jest.spyOn(ScrollView.prototype as unknown as { scrollTo: () => void }, 'scrollTo').mockImplementation(() => undefined);
    const windowHeight = Dimensions.get('window').height;
    const measureInWindow = jest.fn((cb: (x: number, y: number, w: number, h: number) => void) => cb(0, windowHeight - 200, 300, 40));
    jest.spyOn(TextInput.State, 'currentlyFocusedInput').mockReturnValue({ measureInWindow } as never);

    await render(
      <Screen>
        <AppText>Body</AppText>
      </Screen>,
    );
    expect(screen.getByTestId('screen-scroll')).toBeTruthy();

    await act(async () => {
      handlers.keyboardDidShow({ endCoordinates: { height: 300, screenY: windowHeight - 300, screenX: 0, width: 400 } } as KeyboardEvent);
      jest.advanceTimersByTime(60);
    });

    expect(measureInWindow).toHaveBeenCalled();
    expect(screen.getByText('Body')).toBeTruthy();
    expect(scrollTo).toHaveBeenCalledWith({ y: 140 + spacing.md, animated: true });
    jest.useRealTimers();
  });
});
