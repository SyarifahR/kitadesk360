import { MaterialIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { useWindowDimensions, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isFeatureEnabled } from '@/config/features';
import { useNewAnnouncements } from '@/features/announcements/useNewAnnouncements';
import { badgeText } from '@/features/chat/logic';
import { useWaitingClaims } from '@/features/claims/useClaims';
import { useUnreadTotal } from '@/features/chat/useUnread';
import { salesSections } from '@/features/sales/logic';
import { fontFamily, useColors } from '@/theme';
import { themedScreen } from '@/theme/ThemeScope';

const WIDE = 768;
const belowIcon = { fontSize: 11, lineHeight: 16, marginHorizontal: -4, maxWidth: '116%' } as const;
const besideIcon = { fontSize: 14, lineHeight: 20, marginStart: 10 } as const;

type IconName = ComponentProps<typeof MaterialIcons>['name'];

function tabIcon(name: IconName) {
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <MaterialIcons name={name} color={typeof color === 'string' ? color : undefined} size={size} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const unread = useUnreadTotal();
  const news = useNewAnnouncements();
  const claims = useWaitingClaims().length;
  const wide = useWindowDimensions().width >= WIDE;
  const badgeStyle = { backgroundColor: colors.primary, color: colors.textOnPrimary, fontFamily: fontFamily.medium };
  return (
    <Tabs
      screenLayout={themedScreen}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarLabelPosition: wide ? 'beside-icon' : 'below-icon',
        tabBarLabelStyle: { fontFamily: fontFamily.medium, flexShrink: 0, ...(wide ? besideIcon : belowIcon) },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          height: 64 + insets.bottom,
          paddingTop: 0,
          paddingBottom: insets.bottom,
        },
        tabBarItemStyle: { paddingVertical: 3 },
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: tabIcon('home'),
          tabBarBadge: news > 0 ? badgeText(news) : undefined,
          tabBarBadgeStyle: badgeStyle,
          tabBarAccessibilityLabel: news > 0 ? `Home, ${news} new ${news === 1 ? 'announcement' : 'announcements'}` : 'Home',
        }}
      />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar', tabBarIcon: tabIcon('calendar-month') }} />
      <Tabs.Screen name="items" options={{ title: 'Tasks', tabBarIcon: tabIcon('checklist') }} />
      <Tabs.Screen
        name="sales"
        options={{
          title: 'Sales',
          href: salesSections().length > 0 ? undefined : null,
          tabBarIcon: tabIcon('trending-up'),
          tabBarBadge: claims > 0 ? badgeText(claims) : undefined,
          tabBarBadgeStyle: badgeStyle,
          tabBarAccessibilityLabel: claims > 0 ? `Sales, ${claims} ${claims === 1 ? 'claim' : 'claims'} to approve` : 'Sales',
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          href: isFeatureEnabled('teamChat') ? undefined : null,
          tabBarIcon: tabIcon('chat-bubble-outline'),
          tabBarBadge: unread > 0 ? badgeText(unread) : undefined,
          tabBarBadgeStyle: badgeStyle,
          tabBarAccessibilityLabel: unread > 0 ? `Chat, ${unread} unread` : 'Chat',
        }}
      />
      <Tabs.Screen name="more" options={{ title: 'More', tabBarIcon: tabIcon('menu') }} />
    </Tabs>
  );
}
