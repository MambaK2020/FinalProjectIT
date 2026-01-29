import type { Request } from "express";

// Request c user.id (после authGuard) */
export type AuthedRequest<
  P = unknown,
  ResBody = unknown,
  ReqBody = unknown,
  ReqQuery = unknown
> = Request<P, ResBody, ReqBody, ReqQuery> & {
  user?: { id: string };
};

// Authed + возможный файл (multer) 
export type AuthedFileRequest<
  P = unknown,
  ResBody = unknown,
  ReqBody = unknown,
  ReqQuery = unknown
> = AuthedRequest<P, ResBody, ReqBody, ReqQuery> & {
  file?: Express.Multer.File;
};
