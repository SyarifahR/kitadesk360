import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';

import details from '../package.json';
import { readConfig } from './config';
import { openSource } from './firestore';
import { createServer } from './server';

const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

const source = openSource(() => readConfig(process.env));
const server = createServer(source, details.version);

let closing = false;
async function stop() {
  if (closing) return;
  closing = true;
  setTimeout(() => process.exit(0), 3000).unref();
  await server.close().catch(() => undefined);
  await source.close().catch(() => undefined);
  process.exit(0);
}

process.stdin.on('end', () => void stop());
process.stdin.on('close', () => void stop());
process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());

await server.connect(new StdioServerTransport());
