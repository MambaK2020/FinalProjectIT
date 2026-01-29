import { Router } from "express";
import mongoose from "mongoose";
import { authGuard } from "@/middlewares/authMiddleware.js";
import { getMessages, sendMessage, getRecentThreads } from "@/controllers/messageController.js";

const router = Router();

/** список последних диалогов (левый столбец) */
router.get("/recent", authGuard, getRecentThreads);

/** валидация :targetId */
router.param("targetId", (req, res, next, targetId) => {
  if (!mongoose.isValidObjectId(targetId)) {
    return res.status(400).json({ success: false, message: "Invalid target id" });
  }
  next();
});

/** история / отправка сообщений */
router.get("/:targetId", authGuard, getMessages);
router.post("/:targetId", authGuard, sendMessage);

export default router;
