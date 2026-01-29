import type { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import Follow from "@/models/followModel.js";
import User from "@/models/userModel.js";

//сервис уведомлений
import { notifyFollow, removeFollowNotification } from "@/services/notification.js";

type AuthedReq<P = any, ResB = any, Body = any, Q = any> =
  Request<P, ResB, Body, Q> & { user?: { id: string } };

type UserProjection = { _id: Types.ObjectId; name?: string; fullName?: string; avatar?: string };
type FollowerEdge  = { follower: Types.ObjectId | UserProjection; createdAt?: Date };
type FollowingEdge = { following: Types.ObjectId | UserProjection; createdAt?: Date };

type UserShortDTO = { id: string; name: string; fullName: string; avatar: string };

function toUserDTO(u: Types.ObjectId | UserProjection): UserShortDTO {
  if (typeof u === "object" && u && "_id" in u) {
    return {
      id: String(u._id),
      name: (u as UserProjection).name ?? "",
      fullName: (u as UserProjection).fullName ?? "",
      avatar: (u as UserProjection).avatar ?? "",
    };
  }
  return { id: String(u), name: "", fullName: "", avatar: "" };
}

//GET /api/follows/me/following-count -> { count } 
export async function getMyFollowingCount(req: AuthedReq, res: Response) {
  if (!req.user?.id) return res.status(401).json({ message: "Unauthorized" });
  const count = await Follow.countDocuments({ follower: req.user.id });
  res.json({ count });
}

//GET /api/follows/:userId/followers-список подписчиков 
export async function getFollowers(
  req: Request<{ userId: string }, any, any, { page?: string; limit?: string }>,
  res: Response
) {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ message: "Invalid user id" });
  }

  const page  = Math.max(parseInt(req.query.page  ?? "1",  10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit ?? "20", 10) || 20, 1), 100);
  const skip  = (page - 1) * limit;

  const [edges, total] = await Promise.all([
    Follow.find({ following: userId })
      .populate("follower", "name fullName avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<FollowerEdge[]>()
      .exec(),
    Follow.countDocuments({ following: userId }).exec(),
  ]);

  res.json({
    items: edges.map((e) => toUserDTO(e.follower)),
    page, limit, total,
    hasMore: skip + edges.length < total,
  });
}

//api/follows/:userId/following - на кого подписан пользователь
export async function getFollowing(
  req: Request<{ userId: string }, any, any, { page?: string; limit?: string }>,
  res: Response
) {
  const { userId } = req.params;
  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ message: "Invalid user id" });
  }

  const page  = Math.max(parseInt(req.query.page  ?? "1",  10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit ?? "20", 10) || 20, 1), 100);
  const skip  = (page - 1) * limit;

  const [edges, total] = await Promise.all([
    Follow.find({ follower: userId })
      .populate("following", "name fullName avatar")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean<FollowingEdge[]>()
      .exec(),
    Follow.countDocuments({ follower: userId }).exec(),
  ]);

  res.json({
    items: edges.map((e) => toUserDTO(e.following)),
    page, limit, total,
    hasMore: skip + edges.length < total,
  });
}

//GET /api/follows/:id/state -> { followers, following, followingCount } 
export async function getFollowState(req: AuthedReq<{ id: string }>, res: Response) {
  if (!req.user?.id) return res.status(401).json({ message: "Unauthorized" });

  const targetId = req.params.id;
  if (!mongoose.isValidObjectId(targetId)) {
    return res.status(400).json({ message: "Invalid user id" });
  }

  const [followers, iFollow, followingCount] = await Promise.all([
    Follow.countDocuments({ following: targetId }).exec(),           // сколько людей подписано НА target
    Follow.exists({ follower: req.user.id, following: targetId }),   // я подписан на target?
    Follow.countDocuments({ follower: targetId }).exec(),           // на скольких подписан target
  ]);

  res.json({
    followers,
    following: !!iFollow,
    followingCount,
  });
}

// POST /api/follows/:targetId - подписаться 
export async function followUser(req: AuthedReq<{ targetId: string }>, res: Response) {
  if (!req.user?.id) return res.status(401).json({ message: "Unauthorized" });

  const { targetId } = req.params;
  if (!mongoose.isValidObjectId(targetId)) {
    return res.status(400).json({ message: "Invalid target id" });
  }
  if (targetId === req.user.id) {
    return res.status(400).json({ message: "You cannot follow yourself" });
  }

  const exists = await User.exists({ _id: targetId }).exec();
  if (!exists) return res.status(404).json({ message: "Target user not found" });

  await Follow.updateOne(
    { follower: req.user.id, following: targetId },
    { $setOnInsert: { follower: req.user.id, following: targetId } },
    { upsert: true }
  ).exec();

  // уведомление пользователю, на которого подписались
  await notifyFollow({ actorId: req.user.id, targetUserId: targetId });

  res.json({ following: true });
}

// DELETE /api/follows/:targetId - отписаться 
export async function unfollowUser(req: AuthedReq<{ targetId: string }>, res: Response) {
  if (!req.user?.id) return res.status(401).json({ message: "Unauthorized" });

  const { targetId } = req.params;
  if (!mongoose.isValidObjectId(targetId)) {
    return res.status(400).json({ message: "Invalid target id" });
  }

  await Follow.deleteOne({ follower: req.user.id, following: targetId }).exec();

  // убрать уведомление о фоллове
  await removeFollowNotification({ actorId: req.user.id, targetUserId: targetId });

  res.json({ following: false });
}
