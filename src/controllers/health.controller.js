import { sendSuccess } from '../utils/response.js';

export function health(req, res) {
  sendSuccess(res, { ok: true, uptime: Math.round(process.uptime()) });
}
