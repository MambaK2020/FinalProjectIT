import { Router } from "express";
import mongoose from "mongoose";
import { authGuard } from "@/middlewares/authMiddleware.js";
import {
  listNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
} from "@/controllers/notificationController.js";

const router = Router();

router.param("id", (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ success: false, message: "Invalid notification id" });
  }
  next();
});

// список
router.get("/", authGuard, listNotifications);

// отметить как прочитанное
router.patch("/:id/read", authGuard, markAsRead);

// отметить все как прочитанные (поддерживаем оба пути для совместимости с фронтом)
router.patch("/mark-all-read", authGuard, markAllAsRead);
router.patch("/read-all", authGuard, markAllAsRead);

// удалить
router.delete("/:id", authGuard, deleteNotification);

export default router;
