import { blend, contrastRatio, hexToRgb, WCAG_AA_TEXT } from '../contrast';
import { textPairs } from '../contrastPairs';

describe('contrast helpers', () => {
  it('parses short and long hex colours', () => {
    expect(hexToRgb('#fff')).toEqual({ r: 255, g: 255, b: 255 });
    expect(hexToRgb('#0B1F4D')).toEqual({ r: 11, g: 31, b: 77 });
  });

  it('rejects invalid colours', () => {
    expect(() => hexToRgb('#12')).toThrow();
  });

  it('gives 21:1 for black on white and 1:1 for equal colours', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#2457D6', '#2457D6')).toBeCloseTo(1, 5);
  });

  it('blends a colour over a background', () => {
    expect(blend('#FFFFFF', '#000000', 0.5)).toBe('#808080');
    expect(blend('#FFFFFF', '#000000', 1)).toBe('#FFFFFF');
  });
});

describe('theme text pairs meet WCAG AA', () => {
  it.each(textPairs.map((p) => [p.name, p] as const))('%s', (_name, pair) => {
    expect(contrastRatio(pair.text, pair.background)).toBeGreaterThanOrEqual(WCAG_AA_TEXT);
  });
});
