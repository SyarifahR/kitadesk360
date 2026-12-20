export type TextPart = { text: string; url: string | null };

const LINK = /\b((?:https?:\/\/|www\.)[^\s<>"]+)/gi;
const TRAILING = /[.,;:!?)\]}'"]+$/;

export function splitLinks(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const start = match.index ?? 0;
    const raw = match[1];
    const link = raw.replace(TRAILING, '');
    if (!link || /^(https?:\/\/|www\.)$/i.test(link)) continue;
    if (start > last) parts.push({ text: text.slice(last, start), url: null });
    parts.push({ text: link, url: /^www\./i.test(link) ? `https://${link}` : link });
    last = start + link.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), url: null });
  return parts;
}
