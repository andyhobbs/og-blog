import * as postService from '../services/post.service.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res) {
  sendSuccess(res, await postService.listPosts(req.validated.query));
}

export async function get(req, res) {
  sendSuccess(res, { post: await postService.getPost(req.validated.params.id) });
}

export async function create(req, res) {
  sendSuccess(res, { post: await postService.createPost(req.validated.body) }, 201);
}

export async function replace(req, res) {
  sendSuccess(res, { post: await postService.replacePost(req.validated.params.id, req.validated.body) });
}

export async function patch(req, res) {
  sendSuccess(res, { post: await postService.patchPost(req.validated.params.id, req.validated.body) });
}

export async function remove(req, res) {
  await postService.deletePost(req.validated.params.id);
  sendSuccess(res, null);
}
