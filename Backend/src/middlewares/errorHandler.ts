import type { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";
import { MongoServerError } from "mongodb";
import { AppError } from "@/errors/AppError.js";
import { ErrorCode } from "@/errors/codes.js";

const isProd = process.env.NODE_ENV === "production";

function isValidatorError(e: unknown): e is mongoose.Error.ValidatorError {
  return e instanceof mongoose.Error.ValidatorError;
}
function isCastError(e: unknown): e is mongoose.Error.CastError {
  return e instanceof mongoose.Error.CastError;
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    res.status(err.status).json({
      success: false, message: err.message, code: err.code,
      ...(err.details !== undefined ? { details: err.details } : {}),
    });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const fieldErrors = Object.values(err.errors).map((e) => {
      if (isValidatorError(e)) return { path: e.path, message: e.message, kind: e.kind };
      if (isCastError(e))      return { path: e.path, message: e.message, kind: e.kind };
      return { path: "", message: (e as Error).message };
    });
    res.status(400).json({ success: false, message: "Validation error", code: ErrorCode.VALIDATION_ERROR, details: fieldErrors });
    return;
  }

  if (err instanceof MongoServerError && err.code === 11000) {
    res.status(409).json({
      success: false,
      message: "Duplicate key",
      code: ErrorCode.CONFLICT,
      details: { keys: Object.keys(err.keyPattern ?? {}) },
    });
    return;
  }

  // eslint-disable-next-line no-console
  console.error(err);
  res.status(500).json({
    success: false,
    message: isProd ? "Server error" : (err as Error).message ?? "Server error",
    code: ErrorCode.INTERNAL_ERROR,
  });
}
