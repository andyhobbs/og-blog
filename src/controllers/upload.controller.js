import { saveImage } from '../services/upload.service.js';
import { sendSuccess } from '../utils/response.js';

// Тіло запиту — сам файл (express.raw у маршруті); тип перевіряє сервіс за вмістом
export async function create(req, res) {
  sendSuccess(res, await saveImage(req.body), 201);
}
