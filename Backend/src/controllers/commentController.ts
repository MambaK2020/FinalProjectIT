import mongoose, { Types } from "mongoose";
import type { AuthRequest } from "@/middlewares/authMiddleware.js";
import Comment from "@/models/commentModel.js";
import Post from "@/models/postModel.js";
import { asyncHandler } from "@/utils/asyncHandler.js";
import { AppError } from "@/errors/AppError.js";
import { ErrorCode } from "@/errors/codes.js";

//сервис уведомлений
import { notifyComment, removeCommentNotification } from "@/services/notification.js";

/** DTO */
type UserShortDTO = { id: string; name: string; fullName: string; avatar: string };
type CommentDTO = {
  id: string;
  text: string;
  createdAt: string;
  user: UserShortDTO;
};

function isUserLike(u: unknown): u is { _id: Types.ObjectId; name?: string; fullName?: string; avatar?: string } {
  return typeof u === "object" && u !== null && "_id" in u;
}

function toUserShortDTO(u: unknown): UserShortDTO {
  if (isUserLike(u)) {
    return {
      id: String(u._id),
      name: u.name ?? "",
      fullName: u.fullName ?? "",
      avatar: u.avatar ?? "",
    };
  }
  return { id: String(u), name: "", fullName: "", avatar: "" };
}

function toCommentDTO(c: { _id: unknown; text: string; createdAt?: Date; user: unknown }): CommentDTO {
  return {
    id: String(c._id),
    text: c.text,
    createdAt: new Date(c.createdAt ?? Date.now()).toISOString(),
    user: toUserShortDTO(c.user),
  };
}

//GET /api/comments/post/:postId?page&limit — все комменты поста
export const getCommentsByPost = asyncHandler<
  { postId: string },
  unknown,
  unknown,
  { page?: string; limit?: string }
>(async (req, res) => {
  const { postId } = req.params;

  if (!mongoose.isValidObjectId(postId)) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid post id");
  }

  const page = Math.max(parseInt(req.query.page ?? "1", 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit ?? "20", 10) || 20, 1), 100);
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    Comment.find({ post: postId })
      .populate("user", "name fullName avatar")
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .exec(),
    Comment.countDocuments({ post: postId }).exec(),
  ]);

  res.json({
    items: items.map(toCommentDTO),
    page,
    limit,
    total,
    hasMore: skip + items.length < total,
  });
});

//POST /api/comments/:postId — создать коммент (нужен токен)
export const addComment = asyncHandler<AuthRequest>(async (req, res) => {
  if (!req.user?.id) throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");

  const { postId } = req.params as { postId: string };
  if (!mongoose.isValidObjectId(postId)) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid post id");
  }

  const { text } = req.body as { text?: string };
  if (!text || !text.trim()) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "text is required");
  }
  if (text.trim().length > 2000) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "text is too long");
  }

  const exists = await Post.exists({ _id: postId }).exec();
  if (!exists) throw new AppError(404, ErrorCode.NOT_FOUND, "Post not found");

  const comment = await Comment.create({
    post: postId,
    user: req.user.id,
    text: text.trim(),
  });

  //уведомление владельцу поста о новом комментарии
  await notifyComment({ actorId: req.user.id, postId, commentId: String(comment._id) });

  const populated = await comment.populate("user", "name fullName avatar");
  res.status(201).json({ comment: toCommentDTO(populated) });
});

//api/comments/:commentId — удалить свой коммент (нужен токен) 
export const deleteComment = asyncHandler<AuthRequest>(async (req, res) => {
  if (!req.user?.id) throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");

  const { commentId } = req.params as { commentId: string };
  if (!mongoose.isValidObjectId(commentId)) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid comment id");
  }

  const comment = await Comment.findById(commentId).exec();
  if (!comment) throw new AppError(404, ErrorCode.NOT_FOUND, "Comment not found");

  if (comment.user.toString() !== req.user.id) {
    throw new AppError(403, ErrorCode.FORBIDDEN, "Forbidden");
  }

  await comment.deleteOne();

  //удалить связанное уведомление о комментарии
  await removeCommentNotification({ commentId });

  res.json({ success: true, message: "Comment deleted" });
});
