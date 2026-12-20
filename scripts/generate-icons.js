const fs = require('fs');
const path = require('path');
const { Resvg } = require('@resvg/resvg-js');

const root = path.resolve(__dirname, '..');
const brandDir = path.join(root, 'assets', 'brand');
const imagesDir = path.join(root, 'assets', 'images');

const NAVY = '#0B1F4D';
const WHITE = '#FFFFFF';

const source = fs.readFileSync(path.join(brandDir, 'handshake-mark.svg'), 'utf8');
const inner = source.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

function markInColour(colour, idSuffix) {
  return inner
    .replace('fill="#FFFFFF">', `fill="${colour}">`)
    .replace(/kd-cuts/g, `kd-cuts-${idSuffix}`);
}

function compose({ size, background, colour, markWidth, cornerRadius = 0, id }) {
  const offset = (size - markWidth) / 2;
  const bg = background
    ? `<rect width="${size}" height="${size}" rx="${cornerRadius}" fill="${background}"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${bg}<svg x="${offset}" y="${offset}" width="${markWidth}" height="${markWidth}" viewBox="0 0 512 512">${markInColour(colour, id)}</svg></svg>`;
}

function writeSvg(name, svg) {
  fs.writeFileSync(path.join(brandDir, name), svg + '\n');
}

function writePng(name, svg) {
  const png = new Resvg(svg, { background: 'rgba(0,0,0,0)' }).render().asPng();
  fs.writeFileSync(path.join(imagesDir, name), png);
}

writeSvg('handshake-mark-navy.svg', source.replace(/fill="#FFFFFF">\s*<g transform/, `fill="${NAVY}">\n    <g transform`));

const appIcon = compose({ size: 1024, background: NAVY, colour: WHITE, markWidth: 820, id: 'icon' });
writeSvg('app-icon.svg', appIcon);
writePng('icon.png', appIcon);

const adaptive = compose({ size: 1024, colour: WHITE, markWidth: 560, id: 'adaptive' });
writePng('android-icon-foreground.png', adaptive);
writePng('android-icon-monochrome.png', adaptive);

writePng('splash-icon.png', compose({ size: 512, colour: WHITE, markWidth: 512, id: 'splash' }));

writePng(
  'favicon.png',
  compose({ size: 196, background: NAVY, colour: WHITE, markWidth: 176, cornerRadius: 40, id: 'favicon' }),
);

process.stdout.write('Icons generated in assets/images\n');
