import { Stack } from 'expo-router';
import { View } from 'react-native';

import { AnnouncementManager } from '@/features/announcements/components/AnnouncementManager';
import { ChatManager } from '@/features/chat/components/ChatManager';
import { UndoDeleteBar } from '@/features/items/components/UndoDeleteBar';
import { PushManager } from '@/features/notifications/components/PushManager';
import { ReminderManager } from '@/features/reminders/components/ReminderManager';
import { useColors } from '@/theme';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  const colors = useColors();
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
      <UndoDeleteBar />
      <ReminderManager />
      <ChatManager />
      <AnnouncementManager />
      <PushManager />
    </View>
  );
}
