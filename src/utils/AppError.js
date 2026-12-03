// Очікувана помилка застосунку: статус HTTP, людське повідомлення, машинний код.
// Обробляється централізовано в src/middleware/errorHandler.js.
export class AppError extends Error {
  /**
   * @param {string} message  повідомлення для користувача
   * @param {number} statusCode HTTP-статус
   * @param {string} code     машинний код, напр. POST_NOT_FOUND
   * @param {Record<string, string>} [details] деталі (помилки полів форми)
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    if (details) this.details = details;
  }

  static notFound(message = 'Не знайдено', code = 'NOT_FOUND') {
    return new AppError(message, 404, code);
  }
}
