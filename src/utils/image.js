// Розпізнавання зображень за вмістом (сигнатурою), а не за заголовками — без зовнішніх бібліотек.

const SIGNATURES = [
  ['png', 'image/png', (b) => b.length > 8 && b.readUInt32BE(0) === 0x89504e47],
  ['jpg', 'image/jpeg', (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  ['gif', 'image/gif', (b) => b.length > 6 && b.toString('ascii', 0, 3) === 'GIF'],
  [
    'webp',
    'image/webp',
    (b) => b.length > 12 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP',
  ],
];

/** @returns {{ ext: string, mime: string } | null} */
export function detectImageType(buf) {
  if (!Buffer.isBuffer(buf)) return null;
  const match = SIGNATURES.find(([, , test]) => test(buf));
  return match ? { ext: match[0], mime: match[1] } : null;
}

/** Розміри з заголовка PNG / GIF / WebP / JPEG. @returns {{ width: number, height: number } | null} */
export function imageSize(b) {
  if (!Buffer.isBuffer(b)) return null;
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47)
    return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
  if (b.length > 10 && b.toString('ascii', 0, 3) === 'GIF')
    return { width: b.readUInt16LE(6), height: b.readUInt16LE(8) };
  if (b.length > 30 && b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP') {
    const kind = b.toString('ascii', 12, 16);
    if (kind === 'VP8X') return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (kind === 'VP8 ') return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) {
        i++;
        continue;
      }
      const marker = b[i + 1];
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      }
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  return null;
}
