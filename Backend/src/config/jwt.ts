// src/config/jwt.ts
import jwt, { type SignOptions } from "jsonwebtoken";
import { mustGetEnv } from "../utils/mustGetEnv.js";

const JWT_SECRET = mustGetEnv("JWT_SECRET");
const JWT_EXPIRES = process.env.JWT_EXPIRES ?? "7d";

export interface JwtPayload {
  sub: string;
  iat: number;
  exp: number;
}

export function signToken(userId: string, options: SignOptions = {}): string {
  // Явно приводим к типам, которых ждут перегрузки jsonwebtoken
  const payload: { sub: string } = { sub: userId };
  const secret: jwt.Secret = JWT_SECRET;
  const opts: SignOptions = {
    ...(options ?? {}),
    expiresIn: JWT_EXPIRES as SignOptions["expiresIn"],
  };

  return jwt.sign(payload, secret, opts);
}

export function verifyToken(token: string): JwtPayload {
  const secret: jwt.Secret = JWT_SECRET;
  return jwt.verify(token, secret) as JwtPayload;
}
