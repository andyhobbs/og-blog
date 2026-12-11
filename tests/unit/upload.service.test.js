import { beforeEach, describe, expect, it, vi } from 'vitest';
import { gifHeader, pngHeader } from '../helpers/fixtures.js';

vi.mock('../../src/models/upload.model.js', () => ({ insert: vi.fn(), findByName: vi.fn() }));

const Upload = await import('../../src/models/upload.model.js');
const { findCoverImage, getImage, saveImage } = await import('../../src/services/upload.service.js');

beforeEach(() => {
  vi.clearAllMocks();
  Upload.insert.mockResolvedValue(true);
});

describe('upload.service', () => {
  it('зберігає файл у базі з розширенням за вмістом', async () => {
    const file = gifHeader();
    const result = await saveImage(file);

    expect(result).toEqual({
      url: expect.stringMatching(/^\/uploads\/[0-9a-f]{24}\.gif$/),
      type: 'image/gif',
      bytes: file.length,
    });
    expect(Upload.insert).toHaveBeenCalledWith({ name: result.url.slice(9), mime: 'image/gif', data: file });
  });

  it('відхиляє не-зображення і не-буфери', async () => {
    await expect(saveImage(Buffer.from('hello world!!'))).rejects.toMatchObject({ statusCode: 415 });
    await expect(saveImage({})).rejects.toMatchObject({ code: 'UNSUPPORTED_MEDIA_TYPE' });
    expect(Upload.insert).not.toHaveBeenCalled();
  });

  it('відхиляє файли, більші за 4 МБ', async () => {
    const big = Buffer.concat([pngHeader(), Buffer.alloc(4 * 1024 * 1024)]);
    await expect(saveImage(big)).rejects.toMatchObject({ statusCode: 413 });
  });

  it('getImage кидає 404 для відсутнього файлу', async () => {
    Upload.findByName.mockResolvedValue(null);
    await expect(getImage('x.png')).rejects.toMatchObject({ statusCode: 404, code: 'NOT_FOUND' });
  });

  it('findCoverImage шукає лише завантажені обкладинки', async () => {
    Upload.findByName.mockResolvedValue({ name: 'a.png' });
    expect(await findCoverImage('https://example.com/a.png')).toBeNull();
    expect(await findCoverImage('')).toBeNull();
    expect(await findCoverImage('/uploads/a.png')).toEqual({ name: 'a.png' });
    expect(Upload.findByName).toHaveBeenCalledWith('a.png');
  });
});
