export function former(byUid: ReadonlyMap<string, unknown>, words: string): string {
  return byUid.size > 0 ? words : '…';
}

export const LEFT_TEAM = 'This person has left the team. Choose someone else.';
