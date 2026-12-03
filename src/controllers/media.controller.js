// Картинки: OG-зображення (для ботів) і загальні обкладинки (для сайту)
import { coverSvg } from '../services/cover.service.js';
import { renderPostImage, renderSiteImage } from '../services/ogImage.service.js';
import { getPost, getSiteStats } from '../services/post.service.js';

const DAY = 86_400;

export async function postOgImage(req, res) {
  const png = await renderPostImage(getPost(req.validated.params.id));
  res.type('png').set('Cache-Control', `public, max-age=${DAY}`).send(png);
}

export async function siteOgImage(req, res) {
  const png = await renderSiteImage(getSiteStats());
  res.type('png').set('Cache-Control', `public, max-age=${DAY}`).send(png);
}

export function postCover(req, res) {
  res
    .type('image/svg+xml')
    .set('Cache-Control', `public, max-age=${7 * DAY}`)
    .send(coverSvg(`cover:${req.validated.params.id}`));
}
