import { Router } from "express";
import multer from "multer";
import mongoose from "mongoose";
import { getProfile, updateProfile } from "@/controllers/userController.js";
import { authGuard } from "@/middlewares/authMiddleware.js";

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// валидация ObjectId в param
router.param("id", (req, res, next, id) => {
  if (!mongoose.isValidObjectId(id)) {
    return res.status(400).json({ success: false, message: "Invalid user id" });
  }
  next();
});

router.get("/:id", getProfile);
router.patch("/me", authGuard, upload.single("avatar"), updateProfile);

export default router;
