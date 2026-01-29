import {
  type NextFunction,
  type Request,
  type Response,
  type RequestHandler,
} from "express";

// Перегрузка №1: собственный тип запроса (например, AuthedRequest/AuthedFileRequest) 
export function asyncHandler<R extends Request>(
  fn: (req: R, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler;

// Перегрузка №2: типизация через дженерики Request (params/body/query) 
export function asyncHandler<
  P = unknown,
  ResBody = unknown,
  ReqBody = unknown,
  ReqQuery = unknown,
  Locals extends Record<string, unknown> = Record<string, unknown>
>(
  fn: (
    req: Request<P, ResBody, ReqBody, ReqQuery, Locals>,
    res: Response<ResBody, Locals>,
    next: NextFunction
  ) => Promise<unknown>
): RequestHandler<P, ResBody, ReqBody, ReqQuery, Locals>;

// Реализация 
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>
): RequestHandler {
  return (req, res, next) => { void fn(req, res, next).catch(next); };
}
