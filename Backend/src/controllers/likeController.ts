import mongoose from "mongoose";
import type { AuthRequest } from "@/middlewares/authMiddleware.js";
import Like from "@/models/likeModel.js";
import Post from "@/models/postModel.js";
import { asyncHandler } from "@/utils/asyncHandler.js";
import { AppError } from "@/errors/AppError.js";
import { ErrorCode } from "@/errors/codes.js";

// сервис уведомлений
import { notifyLike, removeLikeNotification } from "@/services/notification.js";

// DTO лайка для ответа 
type UserShortDTO = { id: string; name: string; fullName: string; avatar: string };
type LikeDTO = { id: string; user: UserShortDTO; createdAt: string };

function toUserShortDTO(u: any): UserShortDTO {
  return {
    id: String(u?._id ?? u),
    name: u?.name ?? "",
    fullName: u?.fullName ?? "",
    avatar: u?.avatar ?? "",
  };
}
function toLikeDTO(l: any): LikeDTO {
  return {
    id: String(l._id),
    user: toUserShortDTO(l.user),
    createdAt: new Date(l.createdAt ?? Date.now()).toISOString(),
  };
}

// GET /api/likes/:postId — список лайков поста + количество 
export const getPostLikes = asyncHandler<{ postId: string }>(async (req, res) => {
  const { postId } = req.params;
  if (!mongoose.isValidObjectId(postId)) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid post id");
  }

  const likes = await Like.find({ post: postId })
    .populate("user", "name fullName avatar")
    .sort({ createdAt: -1 })
    .exec();

  res.json({ count: likes.length, items: likes.map(toLikeDTO) });
});

// POST /api/likes/:postId — поставить лайк (идемпотентно) 
export const addLike = asyncHandler<AuthRequest>(async (req, res) => {
  if (!req.user?.id) throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");

  const { postId } = req.params as { postId: string };
  if (!mongoose.isValidObjectId(postId)) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid post id");
  }

  const exists = await Post.exists({ _id: postId }).exec();
  if (!exists) throw new AppError(404, ErrorCode.NOT_FOUND, "Post not found");

  await Like.updateOne(
    { user: req.user.id, post: postId },
    { $setOnInsert: { user: req.user.id, post: postId } },
    { upsert: true }
  ).exec();

  // уведомление владельцу поста
  await notifyLike({ actorId: req.user.id, postId });

  res.json({ liked: true });
});

// DELETE /api/likes/:postId — снять лайк 
export const removeLike = asyncHandler<AuthRequest>(async (req, res) => {
  if (!req.user?.id) throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");

  const { postId } = req.params as { postId: string };
  if (!mongoose.isValidObjectId(postId)) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid post id");
  }

  await Like.deleteOne({ user: req.user.id, post: postId }).exec();

  // удалить уведомление о лайке
  await removeLikeNotification({ actorId: req.user.id, postId });

  res.json({ liked: false });
});
