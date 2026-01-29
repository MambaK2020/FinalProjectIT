import cors, { CorsOptions } from "cors";

const whitelist = (process.env.CLIENT_URLS ?? process.env.CLIENT_URL ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

const corsOptions: CorsOptions = {
  /**
   * Динамическая проверка origin:
   * - Разрешаем, если origin в белом списке
   * - Разрешаем без origin (Postman/cURL)
   */
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (whitelist.includes(origin)) return callback(null, true);
    return callback(new Error("Not allowed by CORS"));
  },

  credentials: true,

  methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
  exposedHeaders: ["X-Total-Count"], // если хочешь читать этот заголовок на фронте
  maxAge: 86400, // кэш preflight на сутки
};

export const corsMiddleware = cors(corsOptions);
