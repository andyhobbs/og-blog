import { env } from '../config/env.js';
import { renderPage } from '../services/page.service.js';
import { requestBaseUrl } from '../utils/url.js';

export function render(req, res) {
  const { statusCode, html } = renderPage({ pathname: req.path, baseUrl: requestBaseUrl(req, env.BASE_URL) });
  res.status(statusCode).type('html').set('Cache-Control', 'no-cache').send(html);
}
