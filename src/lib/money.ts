export const MAX_AMOUNT = 1_000_000_000_000;

const SYMBOLS: Record<string, string> = { MYR: 'RM', SGD: 'S$', USD: 'US$' };

export function currencySymbol(currency: string): string {
  return SYMBOLS[currency] ?? currency;
}

const GROUPED = /^\d{1,3}(,\d{3})+(\.\d*)?$/;
const DECIMAL_COMMA = /^\d*,\d{1,2}$/;

export function parseMoney(text: string): number | null {
  const typed = text.trim().replace(/^[^\d.,-]+/, '').replace(/\s/g, '');
  if (typed.includes(',') && !GROUPED.test(typed) && !DECIMAL_COMMA.test(typed)) return null;
  const cleaned = DECIMAL_COMMA.test(typed) ? typed.replace(',', '.') : typed.replace(/,/g, '');
  if (!/^(\d+(\.\d{0,2})?|\.\d{1,2})$/.test(cleaned)) return null;
  const amount = Math.round(Number(cleaned) * 100);
  return amount <= MAX_AMOUNT ? amount : null;
}

export function moneyText(amount: number): string {
  const whole = Math.floor(amount / 100);
  const cents = amount % 100;
  return cents ? `${whole}.${String(cents).padStart(2, '0')}` : String(whole);
}

export function formatMoney(amount: number, currency: string): string {
  const [whole, cents] = moneyText(amount).split('.');
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${currencySymbol(currency)} ${grouped}${cents ? `.${cents}` : ''}`;
}
