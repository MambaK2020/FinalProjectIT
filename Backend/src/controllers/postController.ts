import type { Request, Response, NextFunction } from "express";
import path from "node:path";
import fs from "node:fs";
import mongoose from "mongoose";
import Post from "@/models/postModel.js";

const APP_ORIGIN = (process.env.APP_ORIGIN || "http://localhost:3000").replace(/\/$/, "");
const UPLOADS_DIR = path.resolve(process.cwd(), "uploads");

/** ───────── helpers: fs & urls ───────── */
function ensureUploadsDir(): void {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

function saveBufferToUploads(buf: Buffer, origName?: string): { fileName: string; publicUrl: string } {
  ensureUploadsDir();
  const extFromName =
    (origName ?? "").toLowerCase().match(/\.(png|jpe?g|webp|gif)$/)?.[0] ?? ".jpg";
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2)}${extFromName}`;
  fs.writeFileSync(path.join(UPLOADS_DIR, fileName), buf);
  return { fileName, publicUrl: `${APP_ORIGIN}/uploads/${fileName}` };
}

function fileToPublicUrl(file: Express.Multer.File): string | null {
  if (file.filename) return `${APP_ORIGIN}/uploads/${file.filename}`;
  if (file.path) return `${APP_ORIGIN}/uploads/${path.basename(file.path)}`;
  return null;
}

/** ───────── типы для multer на Request ───────── */
type MulterFilesMap =
  | Record<string, Express.Multer.File[] | Express.Multer.File>
  | Express.Multer.File[];

type MulterAugmentedReq<P> = Request<
  P,
  unknown,
  Record<string, unknown>,
  Record<string, string | string[]>
> & {
  file?: Express.Multer.File;
  files?: MulterFilesMap;
  // authGuard добавляет user.id
  user?: { id?: string };
};

/** вытащить первый подходящий файл из req.file / req.files[image|imageFile] */
function pickAnyFile<P>(req: MulterAugmentedReq<P>): Express.Multer.File | undefined {
  if (req.file) return req.file;

  const files = req.files;
  if (!files) return undefined;

  // req.files может быть:
  // - массивом файлов (Express.Multer.File[])
  // - map: field -> File | File[]
  // Разберём оба варианта, без any — через type guards.
  if (Array.isArray(files)) {
    return files[0];
  }

  const getFirst = (v: Express.Multer.File | Express.Multer.File[] | undefined): Express.Multer.File | undefined =>
    Array.isArray(v) ? v[0] : v;

  return getFirst(files["imageFile"] as Express.Multer.File | Express.Multer.File[] | undefined)
      ?? getFirst(files["image"] as Express.Multer.File | Express.Multer.File[] | undefined);
}

/** прочитать data:URL из body.image, если оно есть */
function readDataUrl<P>(req: MulterAugmentedReq<P>): string | null {
  const v = req.body?.["image"];
  if (typeof v !== "string") return null;
  if (!v.startsWith("data:image/")) return null;

  const m = v.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!m) return null;

  const mime = m[1];
  const b64 = m[2];
  const buf = Buffer.from(b64, "base64");

  const ext =
    mime.includes("png") ? ".png" :
    mime.includes("webp") ? ".webp" :
    mime.includes("gif") ? ".gif" : ".jpg";

  return saveBufferToUploads(buf, `upload${ext}`).publicUrl;
}

/** ───────── Контроллеры ───────── */

export async function getAllPosts(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const items = await Post.find({})
      .populate("author", "name avatar fullName")
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    res.json({ items });
  } catch (e) {
    next(e);
  }
}

export async function getExploreFeed(
  req: Request<Record<string, never>, unknown, Record<string, unknown>, Record<string, string>>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const limit = Math.min(Math.max(parseInt(String(req.query.limit ?? "20"), 10) || 20, 1), 60);
    const skip  = Math.max(parseInt(String(req.query.skip ?? "0"), 10) || 0, 0);

    const items = await Post.find({})
      .populate("author", "name avatar fullName")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec();

    res.json({ items, limit, skip, hasMore: items.length === limit });
  } catch (e) {
    next(e);
  }
}

export async function getUserPosts(
  req: Request<{ userId: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { userId } = req.params;
    const items = await Post.find({ author: userId })
      .populate("author", "name avatar fullName")
      .sort({ createdAt: -1 })
      .lean()
      .exec();
    res.json({ items });
  } catch (e) {
    next(e);
  }
}

export async function getPostById(
  req: Request<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const post = await Post.findById(id)
      .populate("author", "name avatar fullName")
      .lean()
      .exec();
    if (!post) {
      res.status(404).json({ message: "Post not found" });
      return;
    }
    res.json({ post });
  } catch (e) {
    next(e);
  }
}

export async function createPost(
  req: MulterAugmentedReq<Record<string, never>>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authorId = req.user?.id;
    if (!authorId || !mongoose.isValidObjectId(authorId)) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    let publicUrl: string | null = null;

    // 1) файл из multer
    const file = pickAnyFile(req);
    if (file) {
      if (file.buffer && file.buffer.length > 0) {
        publicUrl = saveBufferToUploads(file.buffer, file.originalname).publicUrl; // memoryStorage
      } else {
        publicUrl = fileToPublicUrl(file); // diskStorage
      }
    }

    // 2) запасной вариант — data URL
    if (!publicUrl) {
      publicUrl = readDataUrl(req);
    }

    if (!publicUrl) {
      res.status(400).json({ message: "imageFile is required" });
      return;
    }

    const rawDesc = req.body?.["description"];
    const description = typeof rawDesc === "string" ? rawDesc : "";

    const post = await Post.create({
      image: publicUrl,
      description,
      author: authorId,
    });

    const populated = await post.populate("author", "name avatar fullName");
    res.status(201).json({ post: populated.toJSON() });
  } catch (e) {
    next(e);
  }
}

export async function updatePost(
  req: MulterAugmentedReq<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    const post = await Post.findById(id).exec();
    if (!post) {
      res.status(404).json({ message: "Post not found" });
      return;
    }
    if (String(post.author) !== String(userId)) {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    // новая картинка?
    const file = pickAnyFile(req);
    if (file) {
      if (file.buffer && file.buffer.length > 0) {
        post.image = saveBufferToUploads(file.buffer, file.originalname).publicUrl;
      } else {
        const url = fileToPublicUrl(file);
        if (url) post.image = url;
      }
    } else {
      const maybeDataUrl = readDataUrl(req);
      if (maybeDataUrl) post.image = maybeDataUrl;
    }

    const rawDesc = req.body?.["description"];
    if (typeof rawDesc === "string") {
      post.description = rawDesc;
    }

    await post.save();
    const populated = await post.populate("author", "name avatar fullName");
    res.json({ post: populated.toJSON() });
  } catch (e) {
    next(e);
  }
}

export async function deletePost(
  req: MulterAugmentedReq<{ id: string }>,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const userId = req.user?.id;
    if (!userId) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }

    const post = await Post.findById(id).exec();
    if (!post) {
      res.status(404).json({ message: "Post not found" });
      return;
    }
    if (String(post.author) !== String(userId)) {
      res.status(403).json({ message: "Forbidden" });
      return;
    }

    await post.deleteOne();
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
}
