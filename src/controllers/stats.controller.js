import { getSiteStats } from '../services/post.service.js';
import { sendSuccess } from '../utils/response.js';

export async function get(req, res) {
  sendSuccess(res, { stats: await getSiteStats() });
}
