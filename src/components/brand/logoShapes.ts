export const LOGO_VIEWBOX = 512;
export const LOGO_OFFSET = 'translate(0 -51)';

export type LogoRect = {
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
  transform?: string;
};

export const thumb: LogoRect = {
  x: 196,
  y: 176,
  width: 112,
  height: 44,
  rx: 22,
  transform: 'rotate(-14 252 198)',
};

export const solidRects: LogoRect[] = [
  { x: 0, y: -48, width: 176, height: 96, rx: 18, transform: 'translate(84 370) rotate(-35)' },
  { x: -42, y: -62, width: 30, height: 124, rx: 10, transform: 'translate(84 370) rotate(-35)' },
  { x: -176, y: -48, width: 176, height: 96, rx: 18, transform: 'translate(428 370) rotate(35)' },
  { x: 12, y: -62, width: 30, height: 124, rx: 10, transform: 'translate(428 370) rotate(35)' },
  { x: 198, y: 190, width: 156, height: 108, rx: 54 },
  thumb,
];

export const palmEdge = { d: 'M252 190 A54 54 0 0 0 252 298', strokeWidth: 14 };

export const fingerGaps = {
  strokeWidth: 12,
  paths: ['M262 224 V286', 'M294 224 V286', 'M326 228 V282'],
};

export const thumbOutlineWidth = 28;
