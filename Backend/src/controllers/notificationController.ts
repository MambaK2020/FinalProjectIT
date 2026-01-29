import type { Request } from "express";
import { Types } from "mongoose";
import Notification, { type INotification, type NotificationType } from "@/models/notificationModel.js";
import { asyncHandler } from "@/utils/asyncHandler.js";
import { AppError } from "@/errors/AppError.js";
import { ErrorCode } from "@/errors/codes.js";
import type { AuthRequest } from "@/middlewares/authMiddleware.js";
import type { FilterQuery } from "mongoose";

//DTO 
type UserShortDTO = { id: string; name: string; fullName: string; avatar: string };

export type NotificationDTO = {
  id: string;
  type: NotificationType;
  isRead: boolean;
  createdAt: string;

  actor?: UserShortDTO;
  post?: string;
  comment?: string;
  message?: string;
  text?: string;
};

// Проекции для lean/populate 
type ActorProjection = { _id: Types.ObjectId; name?: string; fullName?: string; avatar?: string };
type NotificationProjection = {
  _id: Types.ObjectId;
  type: NotificationType;
  actor?: Types.ObjectId | ActorProjection | null;
  recipient: Types.ObjectId;
  post?: Types.ObjectId | null;
  comment?: Types.ObjectId | null;
  message?: Types.ObjectId | null;
  text?: string;
  isRead: boolean;
  createdAt?: Date;
};

function isActorProjection(v: unknown): v is ActorProjection {
  return typeof v === "object" && v !== null && "_id" in v;
}
function toUserShortDTO(u?: Types.ObjectId | ActorProjection | null): UserShortDTO | undefined {
  if (!u) return undefined;
  if (isActorProjection(u)) {
    return {
      id: String(u._id),
      name: u.name ?? "",
      fullName: u.fullName ?? "",
      avatar: u.avatar ?? "",
    };
  }
  return { id: String(u), name: "", fullName: "", avatar: "" };
}
function toDTO(n: NotificationProjection): NotificationDTO {
  return {
    id: String(n._id),
    type: n.type,
    isRead: n.isRead,
    createdAt: new Date(n.createdAt ?? Date.now()).toISOString(),
    actor: toUserShortDTO(n.actor as any),
    post: n.post ? String(n.post) : undefined,
    comment: n.comment ? String(n.comment) : undefined,
    message: n.message ? String(n.message) : undefined,
    text: n.text || undefined,
  };
}

// GET /api/notifications?page&limit&onlyUnread=true|false 
export const listNotifications = asyncHandler(async (
  req: AuthRequest & Request<unknown, unknown, unknown, { page?: string; limit?: string; onlyUnread?: string }>,
  res
) => {
  if (!req.user?.id) throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");

  const page       = Math.max(parseInt(req.query.page ?? "1", 10) || 1, 1);
  const limit      = Math.min(Math.max(parseInt(req.query.limit ?? "20", 10) || 20, 1), 100);
  const onlyUnread = (req.query.onlyUnread ?? "false").toLowerCase() === "true";
  const skip       = (page - 1) * limit;

  const criteria: FilterQuery<INotification> = { recipient: req.user.id };
  if (onlyUnread) criteria.isRead = false;

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(criteria)
      .populate("actor", "name fullName avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<NotificationProjection[]>()
      .exec(),
    Notification.countDocuments(criteria).exec(),
    Notification.countDocuments({ recipient: req.user.id, isRead: false }).exec(),
  ]);

  res.json({
    items: items.map(toDTO),
    page, limit, total,
    hasMore: skip + items.length < total,
    unreadCount,
  });
});

// PATCH /api/notifications/:id/read — пометить как прочитанное 
export const markAsRead = asyncHandler(async (
  req: AuthRequest & Request<{ id: string }>,
  res
) => {
  if (!req.user?.id) throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");

  const { id } = req.params;

  const n = await Notification.findOneAndUpdate(
    { _id: id, recipient: req.user.id },   // Mongoose приведёт к ObjectId
    { $set: { isRead: true } },
    { new: true }
  )
    .populate("actor", "name fullName avatar")
    .lean<NotificationProjection>()
    .exec();

  if (!n) throw new AppError(404, ErrorCode.NOT_FOUND, "Notification not found");
  res.json({ notification: toDTO(n) });
});

// PATCH /api/notifications/mark-all-read (и /read-all) — пометить все как прочитанные 
export const markAllAsRead = asyncHandler(async (
  req: AuthRequest,
  res
) => {
  if (!req.user?.id) throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");

  const result = await Notification.updateMany(
    { recipient: req.user.id, isRead: false },
    { $set: { isRead: true } }
  ).exec();

  res.json({ updated: result.modifiedCount ?? 0 });
});

// DELETE /api/notifications/:id — удалить 
export const deleteNotification = asyncHandler(async (
  req: AuthRequest & Request<{ id: string }>,
  res
) => {
  if (!req.user?.id) throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");

  const { id } = req.params;
  const del = await Notification.deleteOne({ _id: id, recipient: req.user.id }).exec();
  if (del.deletedCount === 0) throw new AppError(404, ErrorCode.NOT_FOUND, "Notification not found");

  res.json({ success: true });
});
