// Стан входу користувача ({ id, username, role }). Сесія — HttpOnly cookie, тож JavaScript дізнається про неї лише з /api/auth/me.
import { api, onUnauthorized } from './api.js';

export const auth = $state({ user: null, ready: false });

/** Чи може поточний користувач керувати постами (роль admin) */
export const isAdmin = () => auth.user?.role === 'admin';

export async function loadAuth() {
  try {
    auth.user = await api.me();
  } catch {
    auth.user = null;
  } finally {
    auth.ready = true;
  }
}

export async function login(username, password) {
  auth.user = await api.login(username, password);
}

export async function logout() {
  await api.logout().catch(() => {});
  auth.user = null;
}

// сесія закінчилася або її відкликали — ховаємо адмінські кнопки
onUnauthorized(() => (auth.user = null));
