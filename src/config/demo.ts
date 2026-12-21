export type DemoLogin = {
  key: 'head' | 'sales';
  label: string;
  email: string;
  password: string;
};

export function buildDemoLogins(env: Record<string, string | undefined>): DemoLogin[] {
  const entries: DemoLogin[] = [
    {
      key: 'head',
      label: 'Try as Head',
      email: (env.EXPO_PUBLIC_DEMO_HEAD_EMAIL ?? '').trim(),
      password: env.EXPO_PUBLIC_DEMO_HEAD_PASSWORD ?? '',
    },
    {
      key: 'sales',
      label: 'Try as Sales Executive',
      email: (env.EXPO_PUBLIC_DEMO_SALES_EMAIL ?? '').trim(),
      password: env.EXPO_PUBLIC_DEMO_SALES_PASSWORD ?? '',
    },
  ];
  return entries.filter((e) => e.email.length > 0 && e.password.length > 0);
}

export const demoLogins = buildDemoLogins({
  EXPO_PUBLIC_DEMO_HEAD_EMAIL: process.env.EXPO_PUBLIC_DEMO_HEAD_EMAIL,
  EXPO_PUBLIC_DEMO_HEAD_PASSWORD: process.env.EXPO_PUBLIC_DEMO_HEAD_PASSWORD,
  EXPO_PUBLIC_DEMO_SALES_EMAIL: process.env.EXPO_PUBLIC_DEMO_SALES_EMAIL,
  EXPO_PUBLIC_DEMO_SALES_PASSWORD: process.env.EXPO_PUBLIC_DEMO_SALES_PASSWORD,
});

export function isDemoAccount(email: string | null | undefined, logins: readonly DemoLogin[] = demoLogins): boolean {
  const value = email?.trim().toLowerCase();
  return !!value && logins.some((l) => l.email.toLowerCase() === value);
}
