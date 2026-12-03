import { describe, expect, it } from 'vitest';
import { buildTree } from '../../src/services/comment.service.js';
import { emojiFileName } from '../../src/services/ogImage.service.js';
import { plural } from '../../src/utils/text.js';

describe('buildTree', () => {
  it('складає плоский список у дерево, зберігаючи порядок', () => {
    const tree = buildTree([
      { id: 1, parentId: null },
      { id: 2, parentId: 1 },
      { id: 3, parentId: null },
      { id: 4, parentId: 2 },
      { id: 5, parentId: 1 },
    ]);
    expect(tree.map((c) => c.id)).toEqual([1, 3]);
    expect(tree[0].replies.map((c) => c.id)).toEqual([2, 5]);
    expect(tree[0].replies[0].replies[0].id).toBe(4);
  });
});

describe('plural', () => {
  it.each([
    [1, 'коментар'],
    [3, 'коментарі'],
    [5, 'коментарів'],
    [11, 'коментарів'],
    [21, 'коментар'],
    [112, 'коментарів'],
  ])('%i → %s', (n, word) => expect(plural(n, ['коментар', 'коментарі', 'коментарів'])).toBe(word));
});

describe('emojiFileName (Twemoji)', () => {
  it.each([
    ['😀', '1f600'],
    ['❤️', '2764'],
    ['👩‍💻', '1f469-200d-1f4bb'],
    ['🏳️‍🌈', '1f3f3-fe0f-200d-1f308'],
    ['🇺🇦', '1f1fa-1f1e6'],
  ])('%s → %s', (emoji, name) => expect(emojiFileName(emoji)).toBe(name));
});
