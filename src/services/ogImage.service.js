// Генерація OG-зображення 1200×630: розмітка (flexbox) -> satori -> SVG -> resvg -> PNG.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import { env } from '../config/env.js';
import { readingTime, shortHash } from '../utils/text.js';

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
  if (n < 35) return 76;
  if (n < 60) return 64;
  if (n < 90) return 54;
  return 46;
}

function card(post) {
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
    // декоративне коло в куті
    h('div', {
      style: {
        position: 'absolute',
        right: -160,
        top: -160,
        width: 420,
        height: 420,
        borderRadius: 9999,
        background: `linear-gradient(135deg, ${c.a}, ${c.b})`,
        opacity: 0.18,
      },
    }),
    h(
      'div',
      { style: { display: 'flex', flexDirection: 'column', flex: 1, padding: '64px 72px 48px' } },
      // шапка: лого + назва сайту + номер поста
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
        h('div', { style: { margin: '0 14px' } }, '/'),
        h('div', {}, `posts/${post.id ?? 'new'}`),
      ),
      // заголовок
      h(
        'div',
        {
          style: {
            marginTop: 44,
            fontSize: titleSize(post.title),
            fontWeight: 700,
            lineHeight: 1.15,
            letterSpacing: -1,
            display: 'block',
            lineClamp: 3,
            maxWidth: 1000,
          },
        },
        post.title,
      ),
      // опис
      post.excerpt &&
        h(
          'div',
          {
            style: {
              marginTop: 20,
              fontSize: 30,
              color: '#59636e',
              lineHeight: 1.4,
              display: 'block',
              lineClamp: 2,
              maxWidth: 980,
            },
          },
          post.excerpt,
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
            `${formatDate(post.publishedAt || new Date().toISOString())} · ${readingTime(post.body)} хв читання · ${post.comments ?? 0} коментарів`,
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
  const svg = await satori(element, { width: W, height: H, fonts });
  return new Resvg(svg, { fitTo: { mode: 'width', value: W } }).render().asPng();
}

export async function renderPostImage(post) {
  const key = `post:${post.id}:${post.updatedAt}`;
  if (cache.has(key)) {
    const png = cache.get(key);
    remember(key, png); // піднімаємо в кінець — найсвіжіший
    return png;
  }
  const png = await toPng(card(post));
  remember(key, png);
  return png;
}

// ?v= змінюється при редагуванні поста — це скидає кеш прев'ю в Telegram/Facebook
export const postImagePath = (post) => `/og/posts/${post.id}.png?v=${shortHash(`${post.id}:${post.updatedAt}`)}`;
export const siteImagePath = (stats) => `/og/site.png?v=${shortHash(JSON.stringify(stats))}`;
