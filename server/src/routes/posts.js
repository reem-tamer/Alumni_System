import { Router } from "express";
import {
  createComment,
  createPost,
  deleteComment,
  deletePost,
  listComments,
  listPosts,
  updateComment,
  updatePost,
  toggleReaction
} from "../controllers/postController.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";
import { uploadImage, uploadAttachment } from "../middleware/upload.js";

const router = Router();

router.get("/", optionalAuth, listPosts);
router.post("/", requireAuth, uploadAttachment, createPost);
router.patch("/:postId", requireAuth, updatePost);
router.delete("/:postId", requireAuth, deletePost);
router.get("/:postId/comments", listComments);
router.post("/:postId/comments", requireAuth, createComment);
router.patch("/:postId/comments/:commentId", requireAuth, updateComment);
router.delete("/:postId/comments/:commentId", requireAuth, deleteComment);
router.post("/:postId/react", requireAuth, toggleReaction);

export default router;