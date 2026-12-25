import { Stack, useNavigationContainerRef } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { AnnouncementManager } from '@/features/announcements/components/AnnouncementManager';
import { ChatManager } from '@/features/chat/components/ChatManager';
import { UndoDeleteBar } from '@/features/items/components/UndoDeleteBar';
import { PushManager } from '@/features/notifications/components/PushManager';
import { ReminderManager } from '@/features/reminders/components/ReminderManager';
import { pagesChanged, watchPages } from '@/lib/navigation';
import { useColors } from '@/theme';
import { themedScreen } from '@/theme/ThemeScope';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const colors = useColors();
  const navigation = useNavigationContainerRef();

  useEffect(() => {
    watchPages(() => navigation.current?.getRootState());
    return navigation.current?.addListener('state', pagesChanged);
  }, [navigation]);

  return (
    <View style={{ flex: 1 }}>
      <ReminderManager />
      <Stack screenLayout={themedScreen} screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
      <UndoDeleteBar />
      <ChatManager />
      <AnnouncementManager />
      <PushManager />
    </View>
  );
}
