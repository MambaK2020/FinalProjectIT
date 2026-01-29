import { Router } from "express";
import mongoose from "mongoose";
import { authGuard } from "@/middlewares/authMiddleware.js";
import { getPostLikes, addLike, removeLike } from "@/controllers/likeController.js";

const router = Router();

router.param("postId", (req, res, next, postId) => {
  if (!mongoose.isValidObjectId(postId)) {
    return res.status(400).json({ success: false, message: "Invalid post id" });
  }
  next();
});

router.get("/:postId", getPostLikes);
router.post("/:postId", authGuard, addLike);
router.delete("/:postId", authGuard, removeLike);

export default router;
