// Збереження завантажених обкладинок у DATA_DIR/uploads.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { detectImageType } from '../utils/image.js';

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** @returns {{ url: string, type: string, bytes: number }} */
export function saveImage(buffer) {
  const type = detectImageType(buffer);
  if (!type) throw new AppError('Підтримуються PNG, JPEG, WebP і GIF до 5 МБ', 415, 'UNSUPPORTED_MEDIA_TYPE');
  if (buffer.length > MAX_UPLOAD_BYTES) throw new AppError('Файл більший за 5 МБ', 413, 'PAYLOAD_TOO_LARGE');

  fs.mkdirSync(env.UPLOADS_DIR, { recursive: true });
  const name = `${crypto.randomBytes(12).toString('hex')}.${type.ext}`;
  fs.writeFileSync(path.join(env.UPLOADS_DIR, name), buffer);
  return { url: `/uploads/${name}`, type: type.mime, bytes: buffer.length };
}
