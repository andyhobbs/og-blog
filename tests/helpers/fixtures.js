// Мінімальні бінарні заголовки зображень: достатньо для розпізнавання типу й розмірів.

export function pngHeader(width = 1200, height = 630) {
  const buf = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'ascii');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

export function gifHeader(width = 10, height = 20) {
  const buf = Buffer.alloc(16);
  buf.write('GIF89a', 0, 'ascii');
  buf.writeUInt16LE(width, 6);
  buf.writeUInt16LE(height, 8);
  return buf;
}

export function jpegHeader(width = 800, height = 600) {
  // SOI + SOF0 з розмірами
  return Buffer.from([
    0xff,
    0xd8,
    0xff,
    0xc0,
    0x00,
    0x11,
    0x08,
    height >> 8,
    height & 0xff,
    width >> 8,
    width & 0xff,
    0x03,
    0,
    0,
    0,
    0,
  ]);
}

export const validPost = (overrides = {}) => ({
  title: 'Як ми прискорили API',
  excerpt: 'Короткий опис',
  body: 'Перший абзац.\n\nДругий абзац.',
  author: 'Олена Коваль',
  tags: ['Node.js', 'Backend'],
  ...overrides,
});
