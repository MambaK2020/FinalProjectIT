import { Request, Response } from "express";
import { ErrorCode } from "@/errors/codes.js";

export function notFound(_req: Request, res: Response) {
  res.status(404).json({
    success: false,
    message: "Route not found",
    code: ErrorCode.NOT_FOUND,
  });
}
