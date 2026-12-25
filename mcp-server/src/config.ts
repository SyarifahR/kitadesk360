import { TeamError } from './errors';

export type Config = {
  firebase: { apiKey: string; authDomain?: string; projectId: string; appId?: string };
  email: string;
  password: string;
  emulator: { auth: string; host: string; port: number } | null;
};

const DEMO_EMAIL = /^[^@\s]+@([a-z0-9-]+\.)*(example|test|invalid)$/i;

export function isDemoEmail(email: string): boolean {
  return DEMO_EMAIL.test(email);
}

export function readConfig(env: Record<string, string | undefined>): Config {
  const value = (key: string) => env[key]?.trim() ?? '';
  const firebase = {
    apiKey: value('FIREBASE_API_KEY'),
    authDomain: value('FIREBASE_AUTH_DOMAIN') || undefined,
    projectId: value('FIREBASE_PROJECT_ID'),
    appId: value('FIREBASE_APP_ID') || undefined,
  };
  const email = value('DEMO_LEADER_EMAIL');
  const password = value('DEMO_LEADER_PASSWORD');
  if (!firebase.apiKey || !firebase.projectId || !email || !password) {
    throw new TeamError('The KitaDesk360 connection is not set up yet. Run "npm run setup" in the mcp-server folder, then restart it.');
  }
  if (!isDemoEmail(email)) {
    throw new TeamError('This connection only signs in with demo accounts (made-up emails that end in .example), so real team data is never sent to an assistant.');
  }
  const [host, port] = value('FIRESTORE_EMULATOR_HOST').split(':');
  const auth = value('FIREBASE_AUTH_EMULATOR_HOST');
  return { firebase, email, password, emulator: host && port && auth ? { auth, host, port: Number(port) } : null };
}
