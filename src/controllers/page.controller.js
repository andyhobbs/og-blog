import { env } from '../config/env.js';
import { renderPage } from '../services/page.service.js';
import { requestBaseUrl } from '../utils/url.js';

export async function render(req, res) {
  const { statusCode, html } = await renderPage({ pathname: req.path, baseUrl: requestBaseUrl(req, env.BASE_URL) });
  res.status(statusCode).type('html').set('Cache-Control', 'no-cache').send(html);
}
