import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

const folder = path.join(import.meta.dirname, '..');
const target = path.join(folder, '.env');
const source = path.join(folder, '..', '.env');

const COPIES = {
  FIREBASE_API_KEY: 'EXPO_PUBLIC_FIREBASE_API_KEY',
  FIREBASE_AUTH_DOMAIN: 'EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN',
  FIREBASE_PROJECT_ID: 'EXPO_PUBLIC_FIREBASE_PROJECT_ID',
  FIREBASE_APP_ID: 'EXPO_PUBLIC_FIREBASE_APP_ID',
  DEMO_LEADER_PASSWORD: 'DEMO_TEAM_PASSWORD',
};

const read = (file) => (existsSync(file) ? parseEnv(readFileSync(file, 'utf8')) : {});

const app = read(source);
const mine = read(target);
const values = { DEMO_LEADER_EMAIL: mine.DEMO_LEADER_EMAIL?.trim() || 'lead@kitadesk.example' };
for (const [key, from] of Object.entries(COPIES)) values[key] = app[from]?.trim() || mine[key]?.trim() || '';

const missing = Object.keys(values).filter((key) => !values[key]);
if (missing.length > 0) {
  process.stderr.write(`Still empty: ${missing.join(', ')}. Fill in the app's .env and run "npm run seed" there first.\n`);
  process.exit(1);
}

writeFileSync(target, `${Object.entries(values).map(([key, value]) => `${key}='${value}'`).join('\n')}\n`);
process.stdout.write('Done. The settings are saved in mcp-server/.env. This file stays on your computer.\n');
