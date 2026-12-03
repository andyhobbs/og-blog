// Генерація OG-зображення 1200×630: розмітка (flexbox) -> satori -> SVG -> resvg -> PNG.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { env } from '../config/env.js';
import { detectImageType } from '../utils/image.js';
import { plural, readingTime, shortHash } from '../utils/text.js';
import { coverSvg } from './cover.service.js';

const W = 1200;
const H = 630;
const SITE_NAME = env.SITE_NAME;
const FONT_DIR = env.FONT_DIR;

const fonts = [
  {
    name: 'Noto Sans',
    weight: 400,
    style: 'normal',
    data: fs.readFileSync(path.join(FONT_DIR, 'NotoSans-Regular.ttf')),
  },
  { name: 'Noto Sans', weight: 700, style: 'normal', data: fs.readFileSync(path.join(FONT_DIR, 'NotoSans-Bold.ttf')) },
];

// ---- Емодзі: SVG з пакета Twemoji підставляються замість символів (шрифт Noto Sans емодзі не містить) ----
const TWEMOJI_DIR = path.dirname(createRequire(import.meta.url).resolve('@twemoji/svg/package.json'));
const emojiCache = new Map();

// Ім'я файлу за правилами Twemoji: коди символів через "-"; U+FE0F відкидається, якщо немає ZWJ (U+200D)
export function emojiFileName(emoji) {
  const chars = emoji.includes('\u200d') ? emoji : emoji.replace(/\ufe0f/g, '');
  return [...chars].map((ch) => ch.codePointAt(0).toString(16)).join('-');
}

function emojiDataUri(emoji) {
  if (emojiCache.has(emoji)) return emojiCache.get(emoji);
  let uri = '';
  for (const name of new Set([emojiFileName(emoji), emojiFileName(emoji.replace(/\ufe0f/g, ''))])) {
    try {
      uri = `data:image/svg+xml;base64,${fs.readFileSync(path.join(TWEMOJI_DIR, `${name}.svg`)).toString('base64')}`;
      break;
    } catch {
      // такого емодзі в наборі немає — пробуємо інший варіант імені або лишаємо порожнім
    }
  }
  emojiCache.set(emoji, uri);
  return uri;
}

// satori викликає це для символів, яких немає в шрифтах: емодзі — картинкою, решту пропускаємо
const loadAdditionalAsset = async (code, segment) => (code === 'emoji' ? emojiDataUri(segment) : []);

// Простий LRU-кеш у пам'яті: ключ поста включає updatedAt, тож після редагування картинка перегенерується
const cache = new Map();
const CACHE_MAX = 500;
function remember(key, png) {
  cache.delete(key);
  cache.set(key, png);
  if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
}

// Мінімальний аналог JSX: h('div', {style}, ...children)
const h = (type, props, ...children) => ({
  type,
  props: { ...props, children: children.flat().filter((c) => c !== null && c !== false && c !== undefined) },
});

// Детермінована палітра з хешу — у кожного поста свої кольори
function palette(seed) {
  const b = crypto.createHash('sha256').update(String(seed)).digest();
  const hue = Math.round((b[0] / 255) * 360);
  const hue2 = (hue + 40 + (b[1] % 80)) % 360;
  return {
    a: `hsl(${hue}, 75%, 55%)`,
    b: `hsl(${hue2}, 75%, 55%)`,
    soft: `hsl(${hue}, 80%, 96%)`,
    avatar: `hsl(${(hue + 180) % 360}, 55%, 50%)`,
  };
}

const initials = (name = '?') =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

const formatDate = (iso) =>
  new Date(iso).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });

function titleSize(title) {
  const n = title.length;
  if (n < 30) return 64;
  if (n < 55) return 54;
  if (n < 85) return 46;
  return 40;
}

// Невелика обкладинка 16:9 у правій частині картки
const COVER_W = 352;
const COVER_H = 198;

function card(post, coverSrc) {
  const c = palette(`post:${post.id ?? 'new'}`);
  return h(
    'div',
    {
      style: {
        width: W,
        height: H,
        display: 'flex',
        flexDirection: 'column',
        background: `linear-gradient(135deg, #ffffff 55%, ${c.soft})`,
        fontFamily: 'Noto Sans',
        color: '#1f2328',
        position: 'relative',
      },
    },
    h(
      'div',
      { style: { display: 'flex', flexDirection: 'column', flex: 1, padding: '64px 72px 48px' } },
      // шапка: лого + назва сайту
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', fontSize: 30, color: '#59636e' } },
        h(
          'div',
          {
            style: {
              width: 48,
              height: 48,
              borderRadius: 12,
              marginRight: 16,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              background: '#1f2328',
              color: '#fff',
              fontWeight: 700,
              fontSize: 26,
            },
          },
          SITE_NAME[0],
        ),
        h('div', { style: { fontWeight: 700, color: '#1f2328' } }, SITE_NAME),
      ),
      // основна частина: заголовок і опис ліворуч, обкладинка праворуч
      h(
        'div',
        { style: { display: 'flex', alignItems: 'flex-start', marginTop: 40 } },
        h(
          'div',
          { style: { display: 'flex', flexDirection: 'column', flex: 1, marginRight: 44 } },
          h(
            'div',
            {
              style: {
                fontSize: titleSize(post.title),
                fontWeight: 700,
                lineHeight: 1.15,
                letterSpacing: -1,
                display: 'block',
                lineClamp: 3,
              },
            },
            post.title,
          ),
          post.excerpt &&
            h(
              'div',
              {
                style: {
                  marginTop: 18,
                  fontSize: 28,
                  color: '#59636e',
                  lineHeight: 1.4,
                  display: 'block',
                  lineClamp: 2,
                },
              },
              post.excerpt,
            ),
        ),
        coverSrc &&
          h('img', {
            src: coverSrc,
            width: COVER_W,
            height: COVER_H,
            style: {
              width: COVER_W,
              height: COVER_H,
              objectFit: 'cover',
              borderRadius: 20,
              border: '2px solid rgba(31, 35, 40, 0.08)',
              boxShadow: '0 12px 32px rgba(31, 35, 40, 0.18)',
            },
          }),
      ),
      h('div', { style: { flex: 1 } }),
      // футер: автор, дата, теги
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', fontSize: 26, color: '#59636e' } },
        h(
          'div',
          {
            style: {
              width: 56,
              height: 56,
              borderRadius: 9999,
              background: c.avatar,
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 700,
              fontSize: 22,
              marginRight: 16,
            },
          },
          initials(post.author),
        ),
        h(
          'div',
          { style: { display: 'flex', flexDirection: 'column' } },
          h('div', { style: { color: '#1f2328', fontWeight: 700 } }, post.author || 'Автор'),
          h(
            'div',
            { style: { fontSize: 22 } },
            `${formatDate(post.publishedAt || new Date().toISOString())} · ${readingTime(post.body)} хв читання · ${post.comments ?? 0} ${plural(post.comments ?? 0, ['коментар', 'коментарі', 'коментарів'])}`,
          ),
        ),
        h('div', { style: { flex: 1 } }),
        ...(post.tags || []).slice(0, 3).map((tag) =>
          h(
            'div',
            {
              style: {
                marginLeft: 10,
                padding: '6px 18px',
                borderRadius: 9999,
                fontSize: 22,
                border: `2px solid ${c.a}`,
                color: '#1f2328',
                background: '#fff',
              },
            },
            `#${tag}`,
          ),
        ),
      ),
    ),
    // кольорова смуга знизу
    h('div', { style: { height: 16, display: 'flex', background: `linear-gradient(90deg, ${c.a}, ${c.b})` } }),
  );
}

// Картка для головної сторінки сайту
function siteCard({ count, authors, topics, tagline }) {
  const c = palette('site');
  return h(
    'div',
    {
      style: {
        width: W,
        height: H,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        background: '#0d1117',
        fontFamily: 'Noto Sans',
        color: '#f0f6fc',
      },
    },
    h('div', {
      style: {
        position: 'absolute',
        right: -120,
        bottom: -220,
        width: 640,
        height: 640,
        borderRadius: 9999,
        background: `linear-gradient(135deg, ${c.a}, ${c.b})`,
        opacity: 0.35,
      },
    }),
    h(
      'div',
      { style: { display: 'flex', flexDirection: 'column', flex: 1, padding: '80px 80px 64px' } },
      h(
        'div',
        {
          style: {
            width: 96,
            height: 96,
            borderRadius: 24,
            background: '#f0f6fc',
            color: '#0d1117',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 56,
            fontWeight: 700,
          },
        },
        SITE_NAME[0],
      ),
      h('div', { style: { marginTop: 36, fontSize: 88, fontWeight: 700, letterSpacing: -2 } }, SITE_NAME),
      h('div', { style: { marginTop: 8, fontSize: 34, color: '#9198a1', maxWidth: 900 } }, tagline),
      h('div', { style: { flex: 1 } }),
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', fontSize: 26, color: '#c9d1d9' } },
        h('div', { style: { marginRight: 28 } }, `${count} статей`),
        h('div', { style: { marginRight: 28 } }, `${authors} авторів`),
        ...topics.slice(0, 4).map((t) =>
          h(
            'div',
            {
              style: {
                marginRight: 10,
                padding: '4px 16px',
                borderRadius: 9999,
                border: '2px solid #30363d',
                fontSize: 22,
              },
            },
            `#${t}`,
          ),
        ),
      ),
    ),
    h('div', { style: { height: 16, display: 'flex', background: `linear-gradient(90deg, ${c.a}, ${c.b})` } }),
  );
}

/** @param {{ count: number, authors: number, topics: {tag: string}[], tagline: string }} stats */
export async function renderSiteImage(stats) {
  const data = { ...stats, topics: stats.topics.map((t) => t.tag) };
  const key = `site:${JSON.stringify(data)}`;
  if (cache.has(key)) return cache.get(key);
  const png = await toPng(siteCard(data));
  remember(key, png);
  return png;
}

async function toPng(element) {
  const svg = await satori(element, { width: W, height: H, fonts, loadAdditionalAsset });
  return new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng();
}

const toDataUri = (buf, mime) => `data:${mime};base64,${buf.toString('base64')}`;

// Загальна обкладинка поста (та сама, що на сайті), растеризована під розмір картки з запасом на retina
function genericCover(post) {
  const svg = coverSvg(`cover:${post.id}`);
  const png = new Resvg(svg, { fitTo: { mode: 'width', value: COVER_W * 2 } }).render().asPng();
  return toDataUri(png, 'image/png');
}

// Завантажена обкладинка, якщо це PNG або JPEG (їх надійно читають satori і resvg).
// Зовнішні https-обкладинки не завантажуємо: сервер не має ходити за URL, які задав користувач.
function uploadedCover(post) {
  if (!post.cover?.startsWith('/uploads/')) return null;
  const file = path.join(env.UPLOADS_DIR, path.basename(post.cover));
  if (path.dirname(file) !== env.UPLOADS_DIR) return null;
  try {
    const buf = fs.readFileSync(file);
    const type = detectImageType(buf);
    return type && (type.ext === 'png' || type.ext === 'jpg') ? toDataUri(buf, type.mime) : null;
  } catch {
    return null;
  }
}

export async function renderPostImage(post) {
  const key = `post:${post.id}:${post.updatedAt}:${post.comments}`;
  if (cache.has(key)) {
    const png = cache.get(key);
    remember(key, png); // піднімаємо в кінець — найсвіжіший
    return png;
  }
  const uploaded = uploadedCover(post);
  let png;
  try {
    png = await toPng(card(post, uploaded ?? genericCover(post)));
  } catch (err) {
    // пошкоджений або нестандартний файл обкладинки не повинен ламати прев'ю
    if (!uploaded) throw err;
    png = await toPng(card(post, genericCover(post)));
  }
  remember(key, png);
  return png;
}

// Збільшуйте при зміні дизайну карток: зміниться ?v= в усіх og:image, і месенджери візьмуть нові картинки
const DESIGN_VERSION = 2;

// ?v= змінюється при редагуванні поста — це скидає кеш прев'ю в Telegram/Facebook
export const postImagePath = (post) =>
  `/og/posts/${post.id}.png?v=${shortHash(`${DESIGN_VERSION}:${post.id}:${post.updatedAt}:${post.comments}`)}`;
export const siteImagePath = (stats) => `/og/site.png?v=${shortHash(`${DESIGN_VERSION}:${JSON.stringify(stats)}`)}`;
