import { fireEvent, render, screen } from '@testing-library/react-native';

import {
  AppText,
  BrandLockup,
  Card,
  Chip,
  clampProgress,
  EmptyState,
  GradientHeader,
  PrimaryButton,
  ProgressBar,
  SecondaryButton,
  TextButton,
  TextField,
} from '@/components';
import { NotConfiguredScreen } from '@/features/setup/NotConfiguredScreen';
import { maxFontScale } from '@/theme';

describe('AppText', () => {
  it('caps system font scaling', async () => {
    await render(<AppText>Hello</AppText>);
    expect(screen.getByText('Hello').props.maxFontSizeMultiplier).toBe(maxFontScale);
  });
});

describe('buttons', () => {
  it('calls onPress and exposes a button role', async () => {
    const onPress = jest.fn();
    await render(<PrimaryButton label="Save" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not fire when disabled or loading', async () => {
    const onPress = jest.fn();
    await render(
      <>
        <SecondaryButton label="Disabled" onPress={onPress} disabled />
        <TextButton label="Loading" onPress={onPress} loading />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Disabled' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Loading' }));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Loading' })).toBeBusy();
  });
});

describe('TextField', () => {
  it('labels the input and shows errors', async () => {
    await render(<TextField label="Email" value="" onChangeText={() => {}} error="Enter your email" />);
    expect(screen.getByLabelText('Email')).toBeTruthy();
    expect(screen.getByText('Enter your email')).toBeTruthy();
  });

  it('toggles password visibility', async () => {
    await render(<TextField label="Password" value="secret" onChangeText={() => {}} password />);
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
    expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
    expect(screen.getByRole('button', { name: 'Hide password' })).toBeTruthy();
  });
});

describe('Chip', () => {
  it('reports selection when pressable', async () => {
    await render(<Chip label="Only mine" selected onPress={() => {}} />);
    expect(screen.getByRole('button', { name: 'Only mine' })).toBeSelected();
  });
});

describe('ProgressBar', () => {
  it('clamps values', () => {
    expect(clampProgress(-1)).toBe(0);
    expect(clampProgress(2)).toBe(1);
    expect(clampProgress(Number.NaN)).toBe(0);
    expect(clampProgress(0.25)).toBe(0.25);
  });

  it('exposes its value to screen readers', async () => {
    await render(<ProgressBar value={0.5} label="Progress" />);
    expect(screen.getByRole('progressbar', { name: 'Progress' }).props.accessibilityValue.now).toBe(50);
  });
});

describe('layout components', () => {
  it('render titles as headers', async () => {
    await render(
      <>
        <GradientHeader title="My Day" subtitle="Today" />
        <Card>
          <EmptyState icon="event" title="Nothing today" message="Enjoy the quiet." actionLabel="Add item" onAction={() => {}} />
        </Card>
        <BrandLockup tone="onLight" />
      </>,
    );
    expect(screen.getByRole('header', { name: 'My Day' })).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Nothing today' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add item' })).toBeTruthy();
    expect(screen.getByLabelText('KitaDesk360')).toBeTruthy();
  });
});

describe('NotConfiguredScreen', () => {
  it('lists which settings are missing without showing values', async () => {
    await render(<NotConfiguredScreen missing={['EXPO_PUBLIC_FIREBASE_API_KEY', 'EXPO_PUBLIC_FIREBASE_APP_ID']} />);
    expect(screen.getByRole('header', { name: 'Firebase is not configured' })).toBeTruthy();
    expect(screen.getByText('4 of 6 settings found')).toBeTruthy();
    expect(screen.getAllByText('Missing')).toHaveLength(2);
    expect(screen.getAllByText('Set')).toHaveLength(4);
  });
});
