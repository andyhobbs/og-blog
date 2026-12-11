import { login as loginUser, SESSION_COOKIE, SESSION_TTL_MS } from '../services/auth.service.js';
import { sendSuccess } from '../utils/response.js';

// HttpOnly — недоступна з JavaScript; SameSite=Lax — браузер не надсилає її з POST-запитами чужих сайтів (CSRF)
const cookieOptions = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

export async function login(req, res) {
  const { user, token } = await loginUser(req.validated.body);
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_TTL_MS });
  sendSuccess(res, { user });
}

export function logout(req, res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions(req));
  sendSuccess(res, { user: null });
}

export function me(req, res) {
  res.set('Cache-Control', 'no-store');
  sendSuccess(res, { user: req.user });
}
