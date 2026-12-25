const FIRST_WAIT_MS = 600;
const NEXT_WAIT_MS = 150;

const waiting: (() => void)[] = [];
let timer: ReturnType<typeof setTimeout> | undefined;

function next() {
  waiting.shift()?.();
  timer = waiting.length > 0 ? setTimeout(next, NEXT_WAIT_MS) : undefined;
}

export function takeTurn(job: () => void): () => void {
  waiting.push(job);
  clearTimeout(timer);
  timer = setTimeout(next, FIRST_WAIT_MS);
  return () => {
    const at = waiting.indexOf(job);
    if (at >= 0) waiting.splice(at, 1);
  };
}
