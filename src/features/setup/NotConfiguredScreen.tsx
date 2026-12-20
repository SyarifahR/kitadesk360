import { StyleSheet, View } from 'react-native';

import { AppText, Card, Chip, GradientHeader, IconCircle, LogoMark, ProgressBar, Screen } from '@/components';
import { firebaseEnvKeys, firebaseEnvLabels, type FirebaseEnvKey } from '@/lib/firebaseConfig';
import { spacing, useColors } from '@/theme';

type Props = {
  missing: FirebaseEnvKey[];
};

export function NotConfiguredScreen({ missing }: Props) {
  const colors = useColors();
  const setCount = firebaseEnvKeys.length - missing.length;

  return (
    <Screen
      header={
        <GradientHeader
          title="Firebase is not configured"
          subtitle="KitaDesk360 needs its Firebase settings before anyone can sign in."
          logo={false}
          left={<LogoMark size={48} />}
        />
      }
    >
      <Card style={styles.row}>
        <IconCircle icon="settings" />
        <View style={styles.flex}>
          <AppText variant="h3">How to fix it</AppText>
          <AppText variant="bodySmall" color={colors.textSecondary}>
            Copy .env.example to .env in the project folder and fill in the values from the Firebase console
            (Project settings, Your apps, KitaDesk360 web). Then restart the dev server. On Vercel, add the same
            values as environment variables and redeploy.
          </AppText>
        </View>
      </Card>

      <Card style={styles.list}>
        <AppText variant="h3">
          {setCount} of {firebaseEnvKeys.length} settings found
        </AppText>
        <ProgressBar
          value={setCount / firebaseEnvKeys.length}
          label="Firebase settings found"
          color={colors.success}
        />
        {firebaseEnvKeys.map((key) => {
          const isMissing = missing.includes(key);
          return (
            <View key={key} style={styles.keyRow}>
              <AppText variant="body" style={styles.flex}>
                {firebaseEnvLabels[key]}
              </AppText>
              <Chip label={isMissing ? 'Missing' : 'Set'} tone={isMissing ? 'error' : 'success'} />
            </View>
          );
        })}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.lg,
    alignItems: 'flex-start',
  },
  flex: {
    flex: 1,
    gap: spacing.xs,
  },
  list: {
    gap: spacing.md,
  },
  keyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
});
