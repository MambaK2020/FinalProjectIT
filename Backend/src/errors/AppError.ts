import { ErrorCode } from "./codes.js";

export class AppError<TDetails = unknown> extends Error {
  public readonly status: number;
  public readonly code: ErrorCode;
  public readonly details?: TDetails;

  constructor(status: number, code: ErrorCode, message: string, details?: TDetails) {
    super(message);
    this.name = "AppError";
    this.status = status;
    this.code = code;
    this.details = details;

    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace?.(this, this.constructor);
  }
}