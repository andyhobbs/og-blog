// Стандартна успішна відповідь: { status: "success", data: { ... } }
export function sendSuccess(res, data = null, statusCode = 200) {
  return res.status(statusCode).json({ status: 'success', data });
}
