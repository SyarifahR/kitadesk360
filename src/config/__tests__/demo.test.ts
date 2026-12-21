import { buildDemoLogins, isDemoAccount } from '../demo';

describe('demo logins', () => {
  const logins = buildDemoLogins({
    EXPO_PUBLIC_DEMO_HEAD_EMAIL: ' Head@kitadesk.example ',
    EXPO_PUBLIC_DEMO_HEAD_PASSWORD: 'x',
    EXPO_PUBLIC_DEMO_SALES_EMAIL: 'sales@kitadesk.example',
  });

  it('offers only logins that are fully filled in', () => {
    expect(logins.map((l) => l.key)).toEqual(['head']);
  });

  it('recognises a demo account by its email only', () => {
    expect(isDemoAccount('head@KitaDesk.example', logins)).toBe(true);
    expect(isDemoAccount('someone@example.com', logins)).toBe(false);
    expect(isDemoAccount(null, logins)).toBe(false);
    expect(isDemoAccount('', logins)).toBe(false);
  });
});
