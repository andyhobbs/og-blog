import * as commentService from '../services/comment.service.js';
import { sendSuccess } from '../utils/response.js';

export function list(req, res) {
  sendSuccess(res, commentService.listComments(req.validated.params.id));
}

export function create(req, res) {
  const comment = commentService.createComment(req.validated.params.id, req.validated.body);
  sendSuccess(res, { comment }, 201);
}
