const CHARACTER_WIDTH = 8;
const MAX_ROWS = 4;

export function inputRows(text: string, width: number): number | undefined {
  const perLine = Math.max(1, Math.floor(width / CHARACTER_WIDTH));
  const rows = text.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / perLine)), 0);
  return Math.min(MAX_ROWS, rows);
}
