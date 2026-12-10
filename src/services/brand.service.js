// Лого сайту — єдине джерело для шапки сайту, favicon, apple-touch-icon і OG-зображень.
// Знак: термінальний запрошувач «>_» на градієнтному квадраті — «нотатки розробника».
import { Resvg } from '@resvg/resvg-js';

const GRADIENT = ['#6366f1', '#a855f7'];

/**
 * @param {{ rounded?: boolean }} [options] rounded: false — квадрат без заокруглень
 *   (iOS сам обрізає apple-touch-icon, прозорі кути там стали б чорними)
 */
export function logoSvg({ rounded = true } = {}) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs>
    <linearGradient id="logo-bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${GRADIENT[0]}"/>
      <stop offset="1" stop-color="${GRADIENT[1]}"/>
    </linearGradient>
  </defs>
  <rect width="64" height="64" rx="${rounded ? 15 : 0}" fill="url(#logo-bg)"/>
  <path d="M19 21.5 30 32 19 42.5" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M35.5 42.5H46" fill="none" stroke="#fff" stroke-width="6.5" stroke-linecap="round"/>
</svg>`;
}

export const logoDataUri = () => `data:image/svg+xml;base64,${Buffer.from(logoSvg()).toString('base64')}`;

const pngCache = new Map();

export function logoPng(size, options) {
  const key = `${size}:${JSON.stringify(options ?? {})}`;
  if (!pngCache.has(key)) {
    const png = new Resvg(logoSvg(options), { fitTo: { mode: 'width', value: size } }).render().asPng();
    pngCache.set(key, png);
  }
  return pngCache.get(key);
}

// ICO із вбудованими PNG (підтримується всіма браузерами з Windows Vista / IE 9)
let ico;
export function faviconIco() {
  if (ico) return ico;
  const images = [16, 32, 48].map((size) => ({ size, png: logoPng(size) }));
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);

  let offset = 6 + 16 * images.length;
  const entries = images.map(({ size, png }) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(size, 0); // width
    e.writeUInt8(size, 1); // height
    e.writeUInt8(0, 2); // palette
    e.writeUInt8(0, 3); // reserved
    e.writeUInt16LE(1, 4); // color planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += png.length;
    return e;
  });
  ico = Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
  return ico;
}
