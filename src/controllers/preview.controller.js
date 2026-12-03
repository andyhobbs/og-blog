import { previewUrl } from '../services/preview.service.js';
import { sendSuccess } from '../utils/response.js';

export async function inspect(req, res) {
  const report = await previewUrl(req.validated.query.url, req.get('host'));
  sendSuccess(res, { report });
}
