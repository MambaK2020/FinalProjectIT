import { Router } from "express";
import mongoose from "mongoose";
import { authGuard } from "@/middlewares/authMiddleware.js";
import { getCommentsByPost, addComment, deleteComment } from "@/controllers/commentController.js";

const router = Router();

// Валидация параметров
router.param("postId", (req, res, next, postId) => {
  if (!mongoose.isValidObjectId(postId)) {
    return res.status(400).json({ success: false, message: "Invalid post id" });
  }
  next();
});
router.param("commentId", (req, res, next, commentId) => {
  if (!mongoose.isValidObjectId(commentId)) {
    return res.status(400).json({ success: false, message: "Invalid comment id" });
  }
  next();
});

router.get("/post/:postId", getCommentsByPost);         // список
router.post("/:postId", authGuard, addComment);         // создать
router.delete("/:commentId", authGuard, deleteComment); // удалить своё

export default router;
