const { spawnSync } = require('node:child_process');
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const PORT = 8085;
const SHARED_RULES = path.join('..', '..', 'shared', 'firebase', 'firestore.rules');
const PUBLIC_RULES = path.join('rules-tests', 'kitadesk.rules');
const HEADER = ["rules_version = '2';", '', 'service cloud.firestore {', '  match /databases/{database}/documents {'];
const TESTS = 'npx tsx --test rules-tests/*.rules.ts';
const EMULATOR = 'npx --yes firebase-tools@16.0.1 emulators:exec --config rules-tests/firebase.json --only firestore --project demo-kitadesk';

function isRunning() {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port: PORT });
    const finish = (answer) => {
      socket.destroy();
      resolve(answer);
    };
    socket.setTimeout(1000, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

function emulatorEnv() {
  const env = { ...process.env };
  const studio = 'C:\\Program Files\\Android\\Android Studio\\jbr';
  if (process.platform !== 'win32') return env;
  const pathKey = Object.keys(env).find((key) => key.toLowerCase() === 'path') ?? 'Path';
  if (existsSync(studio)) {
    env.JAVA_HOME = studio;
    env[pathKey] = `${path.join(studio, 'bin')};${env[pathKey]}`;
  }
  const temp = path.join(os.homedir(), '.cache', 'firebase', 'tmp');
  mkdirSync(temp, { recursive: true });
  env.JAVA_TOOL_OPTIONS = `-Djdk.net.unixdomain.tmpdir="${temp.replaceAll('\\', '/')}"`;
  return env;
}

function copyKitaDeskRules() {
  if (!existsSync(SHARED_RULES)) return;
  const lines = readFileSync(SHARED_RULES, 'utf8').split(/\r?\n/);
  const start = lines.findIndex((line) => line.includes('function kdSignedIn()'));
  if (start < 0) throw new Error('The KitaDesk360 section was not found in the shared rules file.');
  writeFileSync(PUBLIC_RULES, `${[...HEADER, ...lines.slice(start)].join('\n').trimEnd()}\n`);
}

async function main() {
  copyKitaDeskRules();
  const command = (await isRunning()) ? TESTS : `${EMULATOR} "${TESTS}"`;
  const result = spawnSync(command, { shell: true, stdio: 'inherit', env: emulatorEnv() });
  process.exit(result.status ?? 1);
}

main();
