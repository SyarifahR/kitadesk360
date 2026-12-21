import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import {
  AppText,
  BrandLockup,
  Card,
  Copyright,
  FormMessage,
  GradientHeader,
  PrimaryButton,
  Screen,
  SecondaryButton,
  TextButton,
  TextField,
} from '@/components';
import { demoLogins, type DemoLogin } from '@/config/demo';
import { spacing, useColors } from '@/theme';

import { signIn } from '../api';
import { friendlyError, validateEmail, validateSignInPassword } from '../logic';

export function SignInScreen() {
  const colors = useColors();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const passwordRef = useRef<TextInputInstance>(null);

  const run = async (key: string, emailValue: string, passwordValue: string) => {
    setBusy(key);
    setFormError(null);
    try {
      await signIn(emailValue, passwordValue);
    } catch (error) {
      setFormError(friendlyError(error));
      setBusy(null);
    }
  };

  const submit = () => {
    const next = {
      email: validateEmail(email) ?? undefined,
      password: validateSignInPassword(password) ?? undefined,
    };
    setErrors(next);
    if (next.email || next.password) return;
    run('form', email, password);
  };

  const tryDemo = (demo: DemoLogin) => run(demo.key, demo.email, demo.password);

  return (
    <Screen
      header={
        <GradientHeader
          logo={false}
          above={<BrandLockup size="large" />}
          title="Welcome back"
          subtitle="Sign in to your sales team's workspace."
        />
      }
    >
      <Card style={styles.form}>
        <TextField
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={errors.email}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          value={password}
          onChangeText={setPassword}
          password
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          error={errors.password}
        />
        <FormMessage message={formError} />
        <PrimaryButton label="Sign in" onPress={submit} loading={busy === 'form'} disabled={busy !== null} />
        <TextButton label="Forgot password?" onPress={() => router.push('/forgot-password')} />
      </Card>

      {demoLogins.length > 0 ? (
        <Card style={styles.form}>
          <AppText variant="h3">Explore the demo</AppText>
          <AppText variant="bodySmall" color={colors.textSecondary}>
            Look around a sample sales team without creating an account.
          </AppText>
          {demoLogins.map((demo) => (
            <SecondaryButton
              key={demo.key}
              label={demo.label}
              icon={demo.key === 'head' ? 'workspace-premium' : 'badge'}
              onPress={() => tryDemo(demo)}
              loading={busy === demo.key}
              disabled={busy !== null}
            />
          ))}
          <AppText variant="caption" color={colors.textSecondary} align="center">
            Demo data resets regularly.
          </AppText>
        </Card>
      ) : null}

      <View style={styles.footer}>
        <AppText variant="bodySmall" color={colors.textSecondary}>
          New to KitaDesk360?
        </AppText>
        <TextButton label="Create an account" onPress={() => router.push('/sign-up')} />
      </View>
      <Copyright />
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: spacing.lg,
  },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
