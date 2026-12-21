const { spawnSync } = require('node:child_process');
const { existsSync, mkdirSync } = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const PORT = 8085;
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

async function main() {
  const command = (await isRunning()) ? TESTS : `${EMULATOR} "${TESTS}"`;
  const result = spawnSync(command, { shell: true, stdio: 'inherit', env: emulatorEnv() });
  process.exit(result.status ?? 1);
}

main();
