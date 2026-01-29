import { Request, Response } from "express";
import jwt from "jsonwebtoken";
import User from "@/models/userModel.js";
import type { AuthRequest } from "@/middlewares/authMiddleware.js";
import { asyncHandler } from "@/utils/asyncHandler.js";
import { AppError } from "@/errors/AppError.js";
import { ErrorCode } from "@/errors/codes.js";
import { signToken } from "@/config/jwt.js";

/* ====================== ВСПОМОГАТЕЛЬНОЕ ====================== */

type RegisterBody = {
  name: string;
  email: string;
  password: string;
  fullName?: string;
  avatar?: string;
};

type LoginBody = {
  email: string;
  password: string;
};

type UserDTO = {
  id: string;
  name: string;
  email: string;
  fullName: string;
  avatar: string;
  bio?: string;
};

function toUserDTO(u: { _id: unknown; name: string; email: string; fullName?: string; avatar?: string; bio?: string }): UserDTO {
  return {
    id: String(u._id),
    name: u.name,
    email: u.email,
    fullName: u.fullName ?? "",
    avatar: u.avatar ?? "",
    bio: u.bio,
  };
}

// аккуратная проверка дубликата Mongo (11000)
type DupKeyLike = { code?: number; keyPattern?: Record<string, unknown> };
function isDupKeyError(e: unknown): e is DupKeyLike {
  return typeof e === "object" && e !== null && "code" in e && (e as DupKeyLike).code === 11000;
}

// откуда формировать ссылку на фронт (именно на фронт!)
const SITE_ORIGIN =
  (process.env.CLIENT_URL ?? process.env.VITE_SITE_URL ?? "").replace(/\/$/, "") ||
  "http://localhost:5173";

// секрет для reset-токена (используем тот же, что и для auth)
const JWT_SECRET = process.env.JWT_SECRET ?? "";
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not set");
}

/* ====================== REGISTER ====================== */

export const register = asyncHandler<{}, unknown, RegisterBody>(async (req, res) => {
  const { name, email, password, fullName, avatar } = req.body;

  if (!name || !email || !password) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "name, email, password are required");
  }

  const safeEmail = email.trim().toLowerCase();
  const exists = await User.exists({ $or: [{ email: safeEmail }, { name }] });
  if (exists) {
    throw new AppError(409, ErrorCode.CONFLICT, "User with this email or name already exists");
  }

  const user = await User.create({
    name,
    email: safeEmail,
    password,
    fullName,
    avatar,
  }).catch((e) => {
    if (isDupKeyError(e)) {
      throw new AppError(409, ErrorCode.CONFLICT, "User with this email or name already exists");
    }
    throw e;
  });

  const token = signToken(String(user._id));

  return res.status(201).json({
    token,
    user: toUserDTO(user),
  });
});

/* ====================== LOGIN ====================== */

export const login = asyncHandler<{}, unknown, LoginBody>(async (req, res) => {
  const { email, password } = req.body;
  const emailNorm = email.trim().toLowerCase();

  const user = await User.findOne({ email: emailNorm }).select("+password").exec();
  if (!user) {
    throw new AppError(401, ErrorCode.UNAUTHORIZED, "Invalid email or password");
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new AppError(401, ErrorCode.UNAUTHORIZED, "Invalid email or password");
  }

  const token = signToken(String(user._id));

  return res.json({
    token,
    user: toUserDTO(user),
  });
});

/* ====================== ME ====================== */

export const me = asyncHandler(async (req: AuthRequest, res: Response) => {
  if (!req.user?.id) {
    throw new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized");
  }

  const u = await User.findById(req.user.id).select("-password").exec();
  if (!u) {
    throw new AppError(404, ErrorCode.NOT_FOUND, "User not found");
  }

  return res.json({ user: toUserDTO(u) });
});

/* ====================== FORGOT PASSWORD ====================== */
/** POST /api/auth/forgot-password  body: { email } */
export const forgotPassword = asyncHandler<{}, unknown, { email?: string }>(async (req, res) => {
  const email = (req.body?.email ?? "").trim().toLowerCase();
  if (!email) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, "email is required");
  }

  const user = await User.findOne({ email }).exec();
  // Чтобы не палить наличие пользователя — отвечаем одинаково
  if (!user) {
    return res.json({ ok: true });
  }

  // короткоживущий reset-токен (15 минут), со спец-клеймом typ='pwreset'
  const token = jwt.sign({ sub: String(user._id), typ: "pwreset" }, JWT_SECRET, { expiresIn: "15m" });

  const resetUrl = `${SITE_ORIGIN}/reset-password?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;

  // Если SMTP не настроен — просто логируем ссылку (и возвращаем её в дев-режиме)
  const NODE_ENV = process.env.NODE_ENV ?? "development";
  if (NODE_ENV !== "production") {
    console.log("[RESET LINK]", resetUrl);
    return res.json({ ok: true, resetUrl });
  }

  // TODO: подключить реальную отправку письма через nodemailer
  // await sendResetEmail({ to: email, link: resetUrl })

  return res.json({ ok: true });
});

/* ====================== RESET PASSWORD ====================== */
/** POST /api/auth/reset-password  body: { token, email, password } */
export const resetPassword = asyncHandler<{}, unknown, { token?: string; email?: string; password?: string }>(
  async (req, res) => {
    const token = req.body?.token ?? "";
    const email = (req.body?.email ?? "").trim().toLowerCase();
    const password = req.body?.password ?? "";

    if (!token || !email || !password) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, "token, email, password are required");
    }

    let payload: { sub?: string; typ?: string } = {};
    try {
      payload = jwt.verify(token, JWT_SECRET) as { sub?: string; typ?: string };
    } catch {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid or expired token");
    }

    if (payload.typ !== "pwreset" || !payload.sub) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid token");
    }

    const user = await User.findOne({ _id: payload.sub, email }).select("+password").exec();
    if (!user) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, "Invalid token or email");
    }

    // установка нового пароля (хеш произойдёт в pre('save'))
    user.password = password;
    await user.save();

    return res.json({ ok: true });
  }
);
