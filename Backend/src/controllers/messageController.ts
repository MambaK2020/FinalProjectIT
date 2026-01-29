import type { Request } from "express";
import mongoose from "mongoose";
import Message from "@/models/messageModel.js";
import { asyncHandler } from "@/utils/asyncHandler.js";
import { AppError } from "@/errors/AppError.js";
import { ErrorCode } from "@/errors/codes.js";
import { emitToUser } from "@/socket/index.js";
import type { AuthRequest } from "@/middlewares/authMiddleware.js";

//сервис уведомлений
import { notifyMessage } from "@/services/notification.js";

// DTO
export type MessageDTO = {
  id: string;
  sender: string;
  receiver: string;
  text: string;
  createdAt: string;
};

const toDTO = (m: { _id: unknown; sender: unknown; receiver: unknown; text: string; createdAt?: Date }): MessageDTO => ({
  id: String(m._id),
  sender: String(m.sender),
  receiver: String(m.receiver),
  text: m.text,
  createdAt: new Date(m.createdAt ?? Date.now()).toISOString(),
});

// LEFT LIST: recent threads 
// GET /api/messages/recent — последние диалоги (по одному на пользователя) 
export const getRecentThreads = asyncHandler(async (req: AuthRequest, res) => {
  if (!req.user?.id) throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");

  const me = new mongoose.Types.ObjectId(req.user.id);

  const agg = await Message.aggregate([
    { $match: { $or: [{ sender: me }, { receiver: me }] } },
    { $sort: { createdAt: -1 } },
    {
      $project: {
        text: 1,
        createdAt: 1,
        partner: { $cond: [{ $eq: ["$sender", me] }, "$receiver", "$sender"] },
      },
    },
    { $group: { _id: "$partner", lastText: { $first: "$text" }, createdAt: { $first: "$createdAt" } } },
    { $sort: { createdAt: -1 } },
    { $limit: 30 },
    {
      $lookup: {
        from: "users",
        localField: "_id",
        foreignField: "_id",
        as: "u",
        pipeline: [{ $project: { name: 1, avatar: 1 } }],
      },
    },
    { $unwind: "$u" },
    {
      $project: {
        _id: 0,
        user: { id: { $toString: "$u._id" }, name: "$u.name", avatar: "$u.avatar" },
        lastText: 1,
        createdAt: { $toString: "$createdAt" },
      },
    },
  ]).exec();

  res.json({ items: agg });
});

// THREAD: history 
// GET /api/messages/:targetId?page&limit 
export const getMessages = asyncHandler(
  async (
    req: AuthRequest & Request<{ targetId: string }, unknown, unknown, { page?: string; limit?: string }>,
    res
  ) => {
    if (!req.user?.id) throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");
    const { targetId } = req.params;

    if (!mongoose.isValidObjectId(targetId)) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid target id");
    }

    const page = Math.max(parseInt(req.query.page ?? "1", 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit ?? "50", 10) || 50, 1), 200);
    const skip = (page - 1) * limit;

    const criteria = {
      $or: [
        { sender: req.user.id, receiver: targetId },
        { sender: targetId, receiver: req.user.id },
      ],
    };

    const [items, total] = await Promise.all([
      Message.find(criteria).sort({ createdAt: 1 }).skip(skip).limit(limit).lean().exec(),
      Message.countDocuments(criteria).exec(),
    ]);

    res.json({
      items: items.map(toDTO),
      page,
      limit,
      total,
      hasMore: skip + items.length < total,
    });
  }
);

//SEND 
// POST /api/messages/:targetId 
export const sendMessage = asyncHandler(
  async (
    req: AuthRequest & Request<{ targetId: string }, unknown, { text?: string }>,
    res
  ) => {
    if (!req.user?.id) {
      throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");
    }

    const { targetId } = req.params;
    if (!mongoose.isValidObjectId(targetId)) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid target id");
    }

    const text = (req.body?.text ?? "").trim();
    if (!text) throw new AppError(400, ErrorCode.VALIDATION_ERROR, "text is required");
    if (text.length > 5000) throw new AppError(400, ErrorCode.VALIDATION_ERROR, "text is too long");

    const msg = await Message.create({
      sender: req.user.id,
      receiver: targetId,
      text,
    });

    const payload: MessageDTO = {
      id: String(msg._id),
      sender: String(msg.sender),
      receiver: String(msg.receiver),
      text: msg.text,
      createdAt: msg.createdAt ? msg.createdAt.toISOString() : new Date().toISOString(),
    };

    //уведомление получателю (для списка уведомлений)
    await notifyMessage({ actorId: req.user.id, targetUserId: targetId, messageId: String(msg._id) });

    // realtime в чат через сокеты
    emitToUser(targetId, "receiveMessage", payload);   // получателю
    emitToUser(req.user.id, "messageSent", payload);   // отправителю (эхо)

    res.status(201).json({ message: payload });
  }
);
