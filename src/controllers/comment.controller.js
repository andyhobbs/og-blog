import * as commentService from '../services/comment.service.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  sendSuccess(res, await commentService.listComments(req.validated.params.id));
}

export async function create(req, res) {
  const comment = await commentService.createComment(req.validated.params.id, req.validated.body);
  sendSuccess(res, { comment }, 201);
}
