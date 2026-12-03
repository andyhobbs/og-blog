import fs from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveImage } from '../../src/services/upload.service.js';
import { gifHeader, pngHeader } from '../helpers/fixtures.js';

afterEach(() => vi.restoreAllMocks());

describe('upload.service', () => {
  it('зберігає файл з розширенням за вмістом', () => {
    const write = vi.spyOn(fs, 'writeFileSync').mockImplementation(() => {});

    const result = saveImage(gifHeader());

    expect(result).toMatchObject({ url: expect.stringMatching(/^\/uploads\/[0-9a-f]{24}\.gif$/), type: 'image/gif' });
    expect(write).toHaveBeenCalledWith(expect.stringMatching(/\.gif$/), expect.any(Buffer));
  });

  it('відхиляє не-зображення і не-буфери', () => {
    expect(() => saveImage(Buffer.from('hello world!!'))).toThrow(expect.objectContaining({ statusCode: 415 }));
    expect(() => saveImage({})).toThrow(expect.objectContaining({ code: 'UNSUPPORTED_MEDIA_TYPE' }));
  });

  it('відхиляє файли, більші за 5 МБ', () => {
    const big = Buffer.concat([pngHeader(), Buffer.alloc(5 * 1024 * 1024)]);
    expect(() => saveImage(big)).toThrow(expect.objectContaining({ statusCode: 413 }));
  });
});
