import { Stack } from 'expo-router';

import { useColors } from '@/theme';

export const unstable_settings = { anchor: 'start' };

export default function OnboardingLayout() {
  const colors = useColors();
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />;
}
