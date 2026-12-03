import * as postService from '../services/post.service.js';
import { sendSuccess } from '../utils/response.js';

export function list(req, res) {
  sendSuccess(res, postService.listPosts(req.validated.query));
}

export function get(req, res) {
  sendSuccess(res, { post: postService.getPost(req.validated.params.id) });
}

export function create(req, res) {
  sendSuccess(res, { post: postService.createPost(req.validated.body) }, 201);
}

export function replace(req, res) {
  sendSuccess(res, { post: postService.replacePost(req.validated.params.id, req.validated.body) });
}

export function patch(req, res) {
  sendSuccess(res, { post: postService.patchPost(req.validated.params.id, req.validated.body) });
}

export function remove(req, res) {
  postService.deletePost(req.validated.params.id);
  sendSuccess(res, null);
}
