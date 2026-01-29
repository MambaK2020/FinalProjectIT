import { Request, Response, NextFunction } from "express";
import jwt, { JwtPayload as JwtPayloadStd } from "jsonwebtoken";
import { AppError } from "@/errors/AppError.js";
import { ErrorCode } from "@/errors/codes.js";

const JWT_SECRET = process.env.JWT_SECRET ?? "";
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not set in environment");
}

interface JwtPayload extends JwtPayloadStd {
  sub: string; // userId
}

export interface AuthRequest extends Request {
  user?: { id: string };
}

export function authGuard(req: AuthRequest, _res: Response, next: NextFunction) {
  const auth = req.headers.authorization ?? "";
  const [scheme, token] = auth.split(" ");

  if (!token || scheme.toLowerCase() !== "bearer") {
    return next(new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized"));
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] }) as JwtPayload;
    req.user = { id: payload.sub };
    return next();
  } catch (err) {
    const name = (err as { name?: string } | null)?.name;
    if (name === "TokenExpiredError") {
      return next(new AppError(401, ErrorCode.UNAUTHORIZED, "Token expired"));
    }
    if (name === "JsonWebTokenError" || name === "NotBeforeError") {
      return next(new AppError(401, ErrorCode.UNAUTHORIZED, "Invalid token"));
    }
    return next(new AppError(401, ErrorCode.UNAUTHORIZED, "Unauthorized"));
  }
}