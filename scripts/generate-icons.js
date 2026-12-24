const path = require('path');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const brandDir = path.join(root, 'assets', 'brand');
const imagesDir = path.join(root, 'assets', 'images');
const publicDir = path.join(root, 'public');

const NAVY = { r: 11, g: 31, b: 77 };
const SOFT_EDGE_START = 22;
const SOFT_EDGE_END = 80;
const INSIDE_RING = 0.86;

async function readRaw(file) {
  const { data, info } = await sharp(file).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

function borderColour({ data, width, height }) {
  const samples = [];
  for (let x = 0; x < width; x += 7) {
    samples.push((0 * width + x) * 3, ((height - 1) * width + x) * 3);
  }
  for (let y = 0; y < height; y += 7) {
    samples.push((y * width) * 3, (y * width + width - 1) * 3);
  }
  const channel = (offset) => {
    const values = samples.map((i) => data[i + offset]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  };
  return { r: channel(0), g: channel(1), b: channel(2) };
}

async function removeBackground(file) {
  const image = await readRaw(file);
  const bg = borderColour(image);
  const out = Buffer.alloc(image.width * image.height * 4);
  for (let i = 0, j = 0; i < image.data.length; i += 3, j += 4) {
    const r = image.data[i];
    const g = image.data[i + 1];
    const b = image.data[i + 2];
    const distance = Math.hypot(r - bg.r, g - bg.g, b - bg.b);
    const alpha = Math.min(1, Math.max(0, (distance - SOFT_EDGE_START) / (SOFT_EDGE_END - SOFT_EDGE_START)));
    const unmix = (value, base) =>
      alpha === 0 ? 0 : Math.round(Math.min(255, Math.max(0, (value - base * (1 - alpha)) / alpha)));
    out[j] = unmix(r, bg.r);
    out[j + 1] = unmix(g, bg.g);
    out[j + 2] = unmix(b, bg.b);
    out[j + 3] = Math.round(alpha * 255);
  }
  return sharp(out, { raw: { width: image.width, height: image.height, channels: 4 } }).png().toBuffer();
}

async function trimmed(buffer) {
  return sharp(buffer).trim({ threshold: 1 }).png().toBuffer();
}

async function fit(buffer, size) {
  return sharp(buffer)
    .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
}

async function onCanvas(mark, { size, markSize, background, radius = 0 }) {
  const markPng = await fit(mark, markSize);
  const offset = Math.round((size - markSize) / 2);
  const bgSvg = background
    ? Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="rgb(${background.r},${background.g},${background.b})"/></svg>`,
      )
    : null;
  const base = bgSvg
    ? sharp(bgSvg)
    : sharp({ create: { width: size, height: size, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });
  return base.composite([{ input: markPng, left: offset, top: offset }]).png().toBuffer();
}

async function silhouette(buffer) {
  const { data, info } = await sharp(buffer).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    data[i] = 255;
    data[i + 1] = 255;
    data[i + 2] = 255;
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

async function withoutRing(mark) {
  const { width, height } = await sharp(mark).metadata();
  const radius = (Math.min(width, height) / 2) * INSIDE_RING;
  const inside = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><circle cx="${width / 2}" cy="${height / 2}" r="${radius}" fill="#fff"/></svg>`,
  );
  return trimmed(await sharp(mark).composite([{ input: inside, blend: 'dest-in' }]).png().toBuffer());
}

async function main() {
  const mark = await trimmed(await removeBackground(path.join(brandDir, 'kitadesk-mark-source.png')));
  const lockup = await trimmed(await removeBackground(path.join(brandDir, 'kitadesk-lockup-source.png')));

  await sharp(await fit(mark, 512)).toFile(path.join(brandDir, 'kitadesk-mark.png'));
  await sharp(lockup).resize({ width: 1200 }).png().toFile(path.join(brandDir, 'kitadesk-lockup.png'));

  await sharp(await onCanvas(mark, { size: 1024, markSize: 800, background: NAVY })).toFile(
    path.join(imagesDir, 'icon.png'),
  );
  const foreground = await onCanvas(mark, { size: 1024, markSize: 620 });
  await sharp(foreground).toFile(path.join(imagesDir, 'android-icon-foreground.png'));
  await sharp(await silhouette(foreground)).toFile(path.join(imagesDir, 'android-icon-monochrome.png'));
  const letters = await silhouette(await withoutRing(mark));
  await sharp(await onCanvas(letters, { size: 192, markSize: 160 })).toFile(path.join(imagesDir, 'notification-icon.png'));
  await sharp(await onCanvas(mark, { size: 512, markSize: 440, background: NAVY })).toFile(
    path.join(imagesDir, 'notification-logo.png'),
  );
  await sharp(await fit(mark, 512)).toFile(path.join(imagesDir, 'splash-icon.png'));
  await sharp(await onCanvas(mark, { size: 196, markSize: 172, background: NAVY, radius: 40 })).toFile(
    path.join(imagesDir, 'favicon.png'),
  );

  const square = (size, share) => onCanvas(mark, { size, markSize: Math.round(size * share), background: NAVY });
  await sharp(await square(180, 0.78)).toFile(path.join(publicDir, 'apple-touch-icon.png'));
  await sharp(await square(192, 0.78)).toFile(path.join(publicDir, 'icons', 'icon-192.png'));
  await sharp(await square(512, 0.78)).toFile(path.join(publicDir, 'icons', 'icon-512.png'));
  await sharp(await square(512, 0.6)).toFile(path.join(publicDir, 'icons', 'icon-maskable-512.png'));

  process.stdout.write('Brand images and icons generated\n');
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
});
