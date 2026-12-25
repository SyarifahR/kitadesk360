import type { Category } from '../logic';

export type ReceiptFacts = { amount: number | null; day: string | null; category: Category | null; shop: string | null };

const MAX_AMOUNT = 100_000_000;
const SHOP_LENGTH = 60;
const SHOP_LINES = 8;

const AMOUNT = /(?:RM|MYR)?\s*(\d{1,3}(?:,\d{3})+|\d+)\s?[.,]\s?(\d{2})(?![\d%])/gi;

const STRONG_TOTAL =
  /\b(GRAND\s*TOTAL|TOTAL\s*(AMOUNT|AMT|DUE|PAYABLE|PAID|SALES?|RM|\(?INC(L|LUSIVE)?)|AMOUNT\s*(DUE|PAYABLE)|NET\s*(TOTAL|AMOUNT)|JUMLAH\s*(BESAR|KESELURUHAN|BAYARAN|PERLU\s*DIBAYAR)|BALANCE\s*DUE)\b/;
const TOTAL = /\b(TOTAL|JUMLAH|AMOUNT|AMT)\b/;
const NOT_TOTAL =
  /(SUB\s*-?\s*TOTAL|\bCHANGE\b|\bBAKI\b|\bCASH\b|\bTUNAI\b|\bTENDER|\bPAID\b|ROUNDING|ROUND\s*ADJ|\bGST\b|\bSST\b|\bTAX\b|\bCUKAI\b|SERVICE\s*(CHARGE|CHG)|DISCOUNT|DISKAUN|SAVING|\bQTY\b|\bITEMS?\b|\bPOINTS?\b|\bVOUCHER\b)/;

const MONTHS: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, MAC: 3, APR: 4, MAY: 5, MEI: 5, JUN: 6, JUL: 7, AUG: 8, OGO: 8, SEP: 9, OCT: 10, OKT: 10, NOV: 11, DEC: 12, DIS: 12,
};
const MONTH_NAMES = Object.keys(MONTHS).join('|');

const NOT_SHOP =
  /\b(RECEIPT|RESIT|INVOICE|INVOIS|TAX|CUKAI|TEL|PHONE|FAX|DATE|TARIKH|TIME|MASA|CASHIER|JURUWANG|GST|SST|REG|WELCOME|SELAMAT|THANK|TERIMA|ORDER|TABLE|MEJA|COPY|SALINAN)\b|WWW\.|HTTP|@|^NO[\s.:]/;

const CATEGORY_WORDS: readonly [Category, RegExp][] = [
  ['parking', /\b(PARKING|CAR\s*PARK|PARKIR|LETAK\s*KERETA)\b/],
  ['toll', /\b(TOLL?|LEBUH\s?RAYA|EXPRESSWAY)\b/],
  ['petrol', /\b(PETRONAS|PETRON|PETROL|SHELL|CALTEX|BHP|DIESEL|RON\s?9[57])\b/],
  ['meals', /\b(RESTORAN|RESTAURANT|CAFE|KAFE|KOPITIAM|COFFEE|KOPI|BAKERY|NASI|MAKANAN|DINE[\s-]?IN)\b/],
];

function linesOf(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function amountsIn(line: string): number[] {
  return [...line.matchAll(AMOUNT)].map((m) => Number(m[1].replace(/,/g, '')) * 100 + Number(m[2])).filter(Number.isSafeInteger);
}

export function findAmount(text: string): number | null {
  const lines = linesOf(text).map((line) => line.toUpperCase());
  const found: { amount: number; rank: number }[] = [];
  lines.forEach((line, index) => {
    const strong = STRONG_TOTAL.test(line);
    if (!strong && (!TOTAL.test(line) || NOT_TOTAL.test(line))) return;
    let values = amountsIn(line);
    const next = lines[index + 1];
    if (values.length === 0 && next && !/[A-Z]{2,}/.test(next.replace(/RM|MYR/g, ''))) values = amountsIn(next);
    const amount = values[values.length - 1];
    if (amount !== undefined) found.push({ amount, rank: strong ? 3 : 2 });
  });
  if (found.length === 0) {
    for (const line of lines) {
      if (!NOT_TOTAL.test(line)) found.push(...amountsIn(line).map((amount) => ({ amount, rank: 1 })));
    }
  }
  const valid = found.filter((f) => f.amount > 0 && f.amount < MAX_AMOUNT);
  if (valid.length === 0) return null;
  const best = Math.max(...valid.map((f) => f.rank));
  return Math.max(...valid.filter((f) => f.rank === best).map((f) => f.amount));
}

function toDay(year: number, month: number, day: number): string | null {
  const full = year < 100 ? 2000 + year : year;
  if (full < 2000 || full > 2100) return null;
  const date = new Date(Date.UTC(full, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}

function datesIn(line: string): string[] {
  const upper = line.toUpperCase();
  const found: (string | null)[] = [];
  for (const m of upper.matchAll(/\b(\d{4})[/.-](\d{1,2})[/.-](\d{1,2})\b/g)) found.push(toDay(Number(m[1]), Number(m[2]), Number(m[3])));
  for (const m of upper.matchAll(/(?:^|[^\d/.-])(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?![\d/.-])/g)) {
    const [first, second, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
    found.push(second > 12 && first <= 12 ? toDay(year, first, second) : toDay(year, second, first));
  }
  for (const m of upper.matchAll(new RegExp(`\\b(\\d{1,2})[\\s./-]*(${MONTH_NAMES})[A-Z]*[\\s.,/-]*(\\d{4}|\\d{2})\\b`, 'g'))) {
    found.push(toDay(Number(m[3]), MONTHS[m[2]], Number(m[1])));
  }
  for (const m of upper.matchAll(new RegExp(`\\b(${MONTH_NAMES})[A-Z]*\\.?\\s+(\\d{1,2}),?\\s+(\\d{4})\\b`, 'g'))) {
    found.push(toDay(Number(m[3]), MONTHS[m[1]], Number(m[2])));
  }
  return found.filter((d): d is string => d !== null);
}

export function findDay(text: string): string | null {
  const lines = linesOf(text);
  const labelled = lines.filter((line) => /\b(DATE|TARIKH|TRX|TXN)\b/i.test(line));
  for (const line of [...labelled, ...lines]) {
    const [first] = datesIn(line);
    if (first) return first;
  }
  return null;
}

export function findCategory(text: string): Category | null {
  const upper = text.toUpperCase();
  return CATEGORY_WORDS.find(([, words]) => words.test(upper))?.[0] ?? null;
}

function titleCase(text: string): string {
  if (/[a-z]/.test(text)) return text;
  return text.toLowerCase().replace(/(^|[\s(&/-])([a-z])/g, (_all, before: string, letter: string) => before + letter.toUpperCase());
}

export function findShop(text: string): string | null {
  for (const raw of linesOf(text).slice(0, SHOP_LINES)) {
    const line = raw
      .replace(/\(?\b\d{5,}[- ]?[A-Z]?\)?/gi, '')
      .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9).]+$/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    const visible = line.replace(/\s/g, '');
    const letters = (visible.match(/[A-Za-z]/g) ?? []).length;
    if (letters < 3 || letters / visible.length < 0.6 || NOT_SHOP.test(line.toUpperCase())) continue;
    return titleCase(line).slice(0, SHOP_LENGTH).trim();
  }
  return null;
}

export function readReceiptText(text: string): ReceiptFacts {
  return { amount: findAmount(text), day: findDay(text), category: findCategory(text), shop: findShop(text) };
}
