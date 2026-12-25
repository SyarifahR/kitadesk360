import {
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
  Barlow_700Bold,
  useFonts,
} from '@expo-google-fonts/barlow';
import { Stack } from 'expo-router';
import { hideAsync, preventAutoHideAsync } from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { setBackgroundColorAsync } from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { KeyboardProvider } from '@/components/keyboard';
import { LoadingScreen } from '@/features/auth/components/LoadingScreen';
import { ProfileErrorScreen } from '@/features/auth/components/ProfileErrorScreen';
import { useGate, useSessionListener } from '@/features/auth/useSessionListener';
import { RemovedScreen } from '@/features/organisation/screens/RemovedScreen';
import { useOrgListener } from '@/features/organisation/useOrgListener';
import { usePhotoSync } from '@/features/organisation/usePhotoSync';
import { useClearRemindersOnLeave } from '@/features/reminders/useClearOnLeave';
import { NotConfiguredScreen } from '@/features/setup/NotConfiguredScreen';
import { firebaseConfigStatus } from '@/lib/firebaseConfig';
import { useSpaceKey } from '@/lib/spaceKey';
import { makeStyles, useColors } from '@/theme';

preventAutoHideAsync();

export default function RootLayout() {
  const styles = useStyles();
  const colors = useColors();
  const [fontsLoaded, fontError] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
  });
  const ready = fontsLoaded || !!fontError;

  useEffect(() => {
    if (ready) hideAsync();
  }, [ready]);

  useEffect(() => {
    setBackgroundColorAsync(colors.background).catch(() => undefined);
  }, [colors.background]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <StatusBar style="light" />
          {firebaseConfigStatus.configured ? (
            <AppNavigator />
          ) : (
            <NotConfiguredScreen missing={firebaseConfigStatus.missing} />
          )}
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function AppNavigator() {
  const colors = useColors();
  useSpaceKey();
  useSessionListener();
  useOrgListener();
  usePhotoSync();
  const gate = useGate();
  useClearRemindersOnLeave(gate);

  if (gate === 'loading') return <LoadingScreen />;
  if (gate === 'error') return <ProfileErrorScreen />;
  if (gate === 'removed') return <RemovedScreen />;

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
      <Stack.Protected guard={gate === 'signedOut'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={gate === 'needsProfile'}>
        <Stack.Screen name="complete-profile" />
      </Stack.Protected>
      <Stack.Protected guard={gate === 'needsOrg'}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={gate === 'waiting'}>
        <Stack.Screen name="waiting" />
      </Stack.Protected>
      <Stack.Protected guard={gate === 'ready'}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
}));
