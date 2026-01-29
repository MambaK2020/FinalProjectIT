// src/routes/postRoutes.ts
import { Router } from "express";
import multer from "multer";
import { authGuard } from "@/middlewares/authMiddleware.js";
import { createPost, updatePost, getAllPosts, getExploreFeed, getUserPosts, getPostById, deletePost } from "@/controllers/postController.js";

const upload = multer({ storage: multer.memoryStorage() }); // можно и diskStorage, контроллер умеет оба
const router = Router();

router.get("/", getAllPosts);
router.get("/explore", getExploreFeed);
router.get("/user/:userId", getUserPosts);
router.get("/:id", getPostById);

router.post(
  "/",
  authGuard,
  upload.fields([
    { name: "imageFile", maxCount: 1 },
    { name: "image",     maxCount: 1 },
  ]),
  createPost
);

router.patch(
  "/:id",
  authGuard,
  upload.fields([
    { name: "imageFile", maxCount: 1 },
    { name: "image",     maxCount: 1 },
  ]),
  updatePost
);

router.delete("/:id", authGuard, deletePost);

export default router;
