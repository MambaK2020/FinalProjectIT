import type { Request } from "express";
import mongoose from "mongoose";

import User from "@/models/userModel.js";
import { asyncHandler } from "@/utils/asyncHandler.js";
import { AppError } from "@/errors/AppError.js";
import { ErrorCode } from "@/errors/codes.js";
import type { AuthedFileRequest } from "@/types/http.js";

// GET /api/users/:id — профиль по id (публичный) 
export const getProfile = asyncHandler(async (
  req: Request<{ id: string }>,
  res
) => {
  const { id } = req.params;

  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid user id");
    // вернуть 400 json
  }

  const u = await User.findById(id).select("-password").lean().exec();
  if (!u) {
    throw new AppError(404, ErrorCode.NOT_FOUND, "User not found");
  }

  res.json({
    user: {
      id: String(u._id),
      name: u.name,
      email: u.email,           
      fullName: u.fullName ?? "",
      avatar: u.avatar ?? "",
      bio: u.bio ?? "",
    },
  });
});

// Тело PATCH /api/users/me 
type UpdateProfileBody = {
  name?: string;
  bio?: string;
  profileImage?: string; 
  avatar?: string;       
};

//PATCH /api/users/me — обновить профиль (name/bio/avatar) 
export const updateProfile = asyncHandler(async (
  req: AuthedFileRequest<{}, unknown, UpdateProfileBody>,
  res
) => {
  if (!req.user?.id) {
    throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");
  }
  const userId = req.user.id;
  const { name, bio, profileImage, avatar } = req.body ?? {};

  const updates: { name?: string; bio?: string; avatar?: string } = {};

  if (typeof name === "string" && name.trim()) updates.name = name.trim();
  if (typeof bio === "string") updates.bio = bio;

  // приоритет: файл из multipart → строковые поля
  if (req.file) {
    const mime = req.file.mimetype || "image/jpeg";
    updates.avatar = `data:${mime};base64,${req.file.buffer.toString("base64")}`;
  } else if (typeof profileImage === "string" && profileImage.trim()) {
    updates.avatar = profileImage.trim();
  } else if (typeof avatar === "string" && avatar.trim()) {
    updates.avatar = avatar.trim();
  }

  // проверка уникальности name, если меняем
  if (updates.name) {
    const exists = await User.exists({ name: updates.name, _id: { $ne: userId } }).exec();
    if (exists) {
      throw new AppError(409, ErrorCode.CONFLICT, "This name is already taken");
    }
  }

  const user = await User.findByIdAndUpdate(
    userId,
    { $set: updates },
    { new: true, runValidators: true }
  )
    .select("-password")
    .lean()
    .exec();

  if (!user) {
    throw new AppError(404, ErrorCode.NOT_FOUND, "User not found");
  }

  res.json({
    user: {
      id: String(user._id),
      name: user.name,
      email: user.email,
      fullName: user.fullName ?? "",
      avatar: user.avatar ?? "",
      bio: user.bio ?? "",
    },
  });
});
