import { getSiteStats } from '../services/post.service.js';
import { sendSuccess } from '../utils/response.js';

export function get(req, res) {
  sendSuccess(res, { stats: getSiteStats() });
}
