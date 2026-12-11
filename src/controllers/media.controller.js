// Картинки: OG-зображення (для ботів), загальні обкладинки (для сайту), лого й іконки
import { faviconIco, logoPng, logoSvg } from '../services/brand.service.js';
import { coverSvg } from '../services/cover.service.js';
import { renderPostImage, renderSiteImage } from '../services/ogImage.service.js';
import { getPost, getSiteStats } from '../services/post.service.js';
import { getImage } from '../services/upload.service.js';

const DAY = 86_400;

export async function postOgImage(req, res) {
  const png = await renderPostImage(await getPost(req.validated.params.id));
  res.type('png').set('Cache-Control', `public, max-age=${DAY}`).send(png);
}

export async function siteOgImage(req, res) {
  const png = await renderSiteImage(await getSiteStats());
  res.type('png').set('Cache-Control', `public, max-age=${DAY}`).send(png);
}

export function postCover(req, res) {
  res
    .type('image/svg+xml')
    .set('Cache-Control', `public, max-age=${7 * DAY}`)
    .send(coverSvg(`cover:${req.validated.params.id}`));
}

export function logo(req, res) {
  res.type('image/svg+xml').set('Cache-Control', `public, max-age=${DAY}`).send(logoSvg());
}

export function favicon(req, res) {
  res.type('image/x-icon').set('Cache-Control', `public, max-age=${DAY}`).send(faviconIco());
}

export function appleTouchIcon(req, res) {
  res
    .type('png')
    .set('Cache-Control', `public, max-age=${DAY}`)
    .send(logoPng(180, { rounded: false }));
}

// Назва завантаженого файлу випадкова й не змінюється — кешуємо назавжди
export async function upload(req, res) {
  const { mime, data } = await getImage(req.validated.params.name);
  res.type(mime).set('Cache-Control', 'public, max-age=31536000, immutable').send(data);
}
