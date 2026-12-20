import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, GradientHeader, Screen } from '@/components';
import { SignOutButton } from '@/features/auth/components/SignOutButton';
import { VerifyEmailBanner } from '@/features/auth/components/VerifyEmailBanner';
import { displayJobTitle, firstName } from '@/features/auth/logic';
import { useSession } from '@/store/session';
import { spacing, useColors } from '@/theme';

import { OptionCard } from '../components/OptionCard';

export function StartScreen() {
  const colors = useColors();
  const profile = useSession((s) => s.profile);

  return (
    <Screen
      header={
        <GradientHeader
          title={profile ? `Hi, ${firstName(profile.fullName)}` : 'Welcome'}
          subtitle={profile ? `@${profile.username} · ${displayJobTitle(profile)}` : undefined}
        />
      }
    >
      <VerifyEmailBanner />
      <View style={styles.intro}>
        <AppText variant="h2" accessibilityRole="header">
          Set up your team
        </AppText>
        <AppText variant="body" color={colors.textSecondary}>
          KitaDesk360 works inside an organisation: your sales team&apos;s shared space.
        </AppText>
      </View>
      <OptionCard
        icon="group-add"
        title="Join with a code"
        description="Your team leader gives you a code like KD-7F3K9Q."
        onPress={() => router.push('/join-org')}
      />
      <OptionCard
        icon="domain-add"
        title="Create an organisation"
        description="For heads of department. You become the Owner."
        onPress={() => router.push('/create-org')}
      />
      <SignOutButton />
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: {
    gap: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
});
