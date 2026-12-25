export class TeamError extends Error {}

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'The demo sign-in was refused. Run "npm run seed" in the app folder and "npm run setup" in mcp-server, then restart the connection.',
  'auth/network-request-failed': 'Could not reach KitaDesk360. Check the internet connection and try again.',
  'auth/too-many-requests': 'Too many sign-ins in a short time. Wait a few minutes and try again.',
  unavailable: 'Could not reach KitaDesk360. Check the internet connection and try again.',
  'permission-denied': 'The demo account is not allowed to read that.',
  'resource-exhausted': 'The free daily reading limit is used up. Try again tomorrow.',
};

export function explain(error: unknown): string {
  if (error instanceof TeamError) return error.message;
  const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
  return MESSAGES[code] ?? MESSAGES[code.replace(/^firestore\//, '')] ?? 'Something went wrong while reading KitaDesk360. Try again in a moment.';
}
