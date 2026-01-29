import {
  Server as IOServer,
  type ServerOptions,
  type Socket,
  type BroadcastOperator,
} from "socket.io";
import type { Server as HTTPServer } from "http";
import { verifyToken } from "@/config/jwt.js";

/* ===== Типы payload'ов ===== */
export type MessageDTO = {
  id: string;
  sender: string;
  receiver: string;
  text: string;
  createdAt: string;
};

type ServerToClientEvents = {
  receiveMessage: (payload: MessageDTO) => void;
  messageSent: (payload: MessageDTO) => void;
};

type ClientToServerEvents = {
  join: (userId: string) => void;
};

type InterServerEvents = Record<string, never>;
type SocketData = { userId?: string };

// Singleton IO 
let io:
  | IOServer<ServerToClientEvents, ClientToServerEvents, InterServerEvents, SocketData>
  | undefined;

export function initSocket(httpServer: HTTPServer) {
  const whitelist = (process.env.CLIENT_URLS ?? process.env.CLIENT_URL ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const cors: ServerOptions["cors"] = {
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      if (
        whitelist.includes(origin) ||
        /^http:\/\/localhost:\d+$/.test(origin) ||
        /^http:\/\/127\.0\.0\.1:\d+$/.test(origin)
      ) {
        return cb(null, true);
      }
      cb(new Error(`Not allowed by Socket.IO CORS: ${origin}`));
    },
    credentials: true,
  };

  io = new IOServer<ServerToClientEvents, ClientToServerEvents, InterServerEvents, SocketData>(
    httpServer,
    { cors }
  );

  // Авторизация токеном при коннекте
  io.use((socket, next) => {
    const token = socket.handshake.auth?.token as string | undefined;
    if (!token) return next(); // позволяем, но без userId
    try {
      const payload = verifyToken(token); // { sub: userId }
      socket.data.userId = payload.sub;
      socket.join(payload.sub);
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on(
    "connection",
    (socket: Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>) => {
      // на случай, если клиент пришлёт join вручную
      socket.on("join", (userId: string) => {
        socket.data.userId = userId;
        socket.join(userId);
      });

      socket.on("disconnect", () => {
        /* no-op */
      });
    }
  );

  return io;
}

export function getIO() {
  if (!io) throw new Error("Socket.IO not initialized");
  return io;
}

//Типобезопасный эмит в «комнату» пользователя 
export function emitToUser<E extends keyof ServerToClientEvents>(
  userId: string,
  event: E,
  ...args: Parameters<ServerToClientEvents[E]>
): void {
  const instance = io;
  if (!instance) return;
  const room = instance.to(userId) as BroadcastOperator<ServerToClientEvents, SocketData>;
  room.emit(event, ...args);
}
