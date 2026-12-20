import fs from 'fs';
import path from 'path';

import { fingerGaps, LOGO_OFFSET, palmEdge, solidRects, thumbOutlineWidth } from '../logoShapes';

const svg = fs.readFileSync(
  path.join(__dirname, '..', '..', '..', '..', 'assets', 'brand', 'handshake-mark.svg'),
  'utf8',
);

function rectMarkup(r: (typeof solidRects)[number]): string {
  const base = `<rect x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" rx="${r.rx}"`;
  return r.transform ? `${base} transform="${r.transform}"` : base;
}

describe('LogoMark matches the source SVG in assets/brand', () => {
  it('uses the same offset', () => {
    expect(svg).toContain(`transform="${LOGO_OFFSET}"`);
  });

  it.each(solidRects.map((r) => [rectMarkup(r)]))('contains %s', (markup) => {
    expect(svg).toContain(markup);
  });

  it('contains the palm edge and finger gaps', () => {
    expect(svg).toContain(`d="${palmEdge.d}" stroke="#000000" stroke-width="${palmEdge.strokeWidth}"`);
    expect(svg).toContain(`stroke-width="${fingerGaps.strokeWidth}"`);
    fingerGaps.paths.forEach((d) => expect(svg).toContain(`d="${d}"`));
  });

  it('contains the thumb outline', () => {
    expect(svg).toContain(`stroke-width="${thumbOutlineWidth}"`);
  });
});
