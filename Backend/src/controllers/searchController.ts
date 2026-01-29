// src/controllers/searchController.ts
import { Types } from "mongoose";
import User from "@/models/userModel.js";
import Post from "@/models/postModel.js";
import { asyncHandler } from "@/utils/asyncHandler.js";
import { AppError } from "@/errors/AppError.js";
import { ErrorCode } from "@/errors/codes.js";

// DTO 
type UserShortDTO = {
  id: string;
  name: string;
  fullName: string;
  avatar: string;
};

type PostDTO = {
  id: string;
  image: string;
  description: string;
  createdAt: string;
  author: {
    id: string;
    name: string;
    fullName: string;
    avatar: string;
  };
};

//Проекции из БД (строгие типы) 
type AuthorProjection = {
  _id: Types.ObjectId;
  name?: string;
  fullName?: string;
  avatar?: string;
};

type PostProjection = {
  _id: Types.ObjectId;
  image: string;
  description?: string;
  createdAt?: Date;
  // после aggregate автор точно объект; после populate — тоже объект,
  // но на всякий случай допускаем и ObjectId в union
  author: Types.ObjectId | AuthorProjection;
};

function isAuthorProjection(v: unknown): v is AuthorProjection {
  return typeof v === "object" && v !== null && "_id" in v;
}

// helpers to DTO 
function toUserShortDTO(u: { _id: unknown; name: string; fullName?: string; avatar?: string }): UserShortDTO {
  return {
    id: String(u._id),
    name: u.name,
    fullName: u.fullName ?? "",
    avatar: u.avatar ?? "",
  };
}

function toPostDTO(p: PostProjection): PostDTO {
  const createdAtISO = new Date(p.createdAt ?? Date.now()).toISOString();
  if (isAuthorProjection(p.author)) {
    return {
      id: String(p._id),
      image: p.image,
      description: p.description ?? "",
      createdAt: createdAtISO,
      author: {
        id: String(p.author._id),
        name: p.author.name ?? "",
        fullName: p.author.fullName ?? "",
        avatar: p.author.avatar ?? "",
      },
    };
  }
  // если вдруг автор не популятед
  return {
    id: String(p._id),
    image: p.image,
    description: p.description ?? "",
    createdAt: createdAtISO,
    author: { id: String(p.author), name: "", fullName: "", avatar: "" },
  };
}

// Контроллеры 


 //GET /api/search/users?q=term&page=1&limit=20
 
export const searchUsers = asyncHandler<
  unknown,
  unknown,
  unknown,
  { q?: string; page?: string; limit?: string }
>(async (req, res) => {
  const q = (req.query.q ?? "").trim();
  if (!q) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Query parameter 'q' is required");
  }
  if (q.length < 2) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Query 'q' must be at least 2 characters");
  }

  const page = Math.max(parseInt(req.query.page ?? "1", 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit ?? "20", 10) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const re = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");

  const [items, total] = await Promise.all([
    User.find({ $or: [{ name: re }, { fullName: re }] })
      .select("name fullName avatar")
      .sort({ name: 1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec(),
    User.countDocuments({ $or: [{ name: re }, { fullName: re }] }).exec(),
  ]);

  res.json({
    items: items.map(toUserShortDTO),
    page,
    limit,
    total,
    hasMore: skip + items.length < total,
  });
});


 // GET /api/search/explore?limit=20
  //(алиас к случайной ленте постов)
 
export const explore = asyncHandler<unknown, unknown, unknown, { limit?: string }>(async (req, res) => {
  const limit = Math.min(Math.max(parseInt(req.query.limit ?? "20", 10) || 20, 1), 50);

  const items = await Post.aggregate<PostProjection>([
    { $sample: { size: limit } },
    {
      $lookup: {
        from: "users",
        localField: "author",
        foreignField: "_id",
        as: "author",
      },
    },
    { $unwind: "$author" },
    {
      $project: {
        image: 1,
        description: 1,
        createdAt: 1,
        "author._id": 1,
        "author.name": 1,
        "author.fullName": 1,
        "author.avatar": 1,
      },
    },
  ]);

  res.json({ items: items.map(toPostDTO), count: items.length });
});
