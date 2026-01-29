import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import { createServer } from "http";

// системные импорты для раздачи /uploads
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// internal (обрати внимание на .js — это правильно для NodeNext/ESM)
import { connectDB } from "@/config/db.js";
import { initSocket } from "@/socket/index.js";

import authRoutes from "@/routes/authRoutes.js";
import userRoutes from "@/routes/userRoutes.js";
import postRoutes from "@/routes/postRoutes.js";
import likeRoutes from "@/routes/likeRoutes.js";
import commentRoutes from "@/routes/commentRoutes.js";
import searchRoutes from "@/routes/searchRoutes.js";
import messageRoutes from "@/routes/messageRoutes.js";
import followRoutes from "@/routes/followRoutes.js";
import notificationRoutes from "@/routes/notificationRoutes.js";

import { notFound } from "@/middlewares/notFound.js";
import { errorHandler } from "@/middlewares/errorHandler.js";

const app = express();

//CORS 

const allowedFromEnv = (process.env.CLIENT_URLS ?? process.env.CLIENT_URL ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

// разрешаем локалхосты вида http://localhost:5173 и т.п.
const localhostPatterns = [/^http:\/\/localhost:\d+$/, /^http:\/\/127\.0\.0\.1:\d+$/];

const corsOptions: cors.CorsOptions = {
  origin(origin, cb) {
    // без origin (например, Postman) — разрешаем
    if (!origin) return cb(null, true);
    if (allowedFromEnv.includes(origin)) return cb(null, true);
    if (localhostPatterns.some((re) => re.test(origin))) return cb(null, true);
    return cb(new Error(`Not allowed by CORS: ${origin}`));
  },
  credentials: true,
  methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
// аккуратный ответ на preflight
app.use((req, res, next) => {
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

/* --------------------------- базовые парсеры --------------------------- */

app.use(cookieParser());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

 //uploads static 

// надёжный __dirname в ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// абсолютный путь к папке uploads рядом с src/
const UPLOADS_DIR = path.resolve(__dirname, "../uploads");

// создаём папку, если её нет
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

// раздаём статику: http://localhost:3000/uploads/<filename>
app.use("/uploads", express.static(UPLOADS_DIR));

/* ------------------------------- health/ping ------------------------------ */

app.get("/", (_req, res) => res.send("Welcome to the Final Project"));
app.get("/healthz", (_req, res) => res.json({ ok: true }));

/* -------------------------------- роутеры -------------------------------- */

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/likes", likeRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/search", searchRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/follows", followRoutes);
app.use("/api/notifications", notificationRoutes);

/* ---------------------- финальные миддлвары (после роутов) ---------------------- */

app.use(notFound);
app.use(errorHandler);

/* ----------------------- старт HTTP + Socket.IO серверов ----------------------- */

const PORT = Number(process.env.PORT) || 3000;

async function start() {
  await connectDB();

  const httpServer = createServer(app);
  initSocket(httpServer);

  httpServer.listen(PORT, () => {
    console.log(`HTTP + Socket.IO running at http://localhost:${PORT}`);
    console.log(`Serving uploads from: ${UPLOADS_DIR}`);
  });
}

// безопасный старт
start().catch((e) => {
  console.error("Fatal start error:", e);
  process.exit(1);
});

// опционально: чтобы логировать необработанные ошибки промисов
process.on("unhandledRejection", (reason) => {
  console.error("UnhandledRejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("UncaughtException:", err);
});
