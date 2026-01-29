import { io, type Socket } from "socket.io-client";

// ДТО сообщения — совпадает с бэком
export type MessageDTO = {
  id: string;
  sender: string;
  receiver: string;
  text: string;
  createdAt: string;
};

// Карта событий (как на сервере)
type ServerToClientEvents = {
  receiveMessage: (payload: MessageDTO) => void;
  messageSent: (payload: MessageDTO) => void;
};

type ClientToServerEvents = {
  join: (userId: string) => void;
};

let socket: Socket<ServerToClientEvents, ClientToServerEvents> | null = null;

// Адрес API (где крутится твой сервер с socket.io)
const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://localhost:3000";

//
//   Открывает (или возвращает уже открытое) соединение.
//   Передавай JWT `token`, а также опционально `userId` — тогда сразу отправим join.

export function connectSocket(token: string, userId?: string) {
  if (socket?.connected) return socket;

  // создаём сокет БЕЗ generics
  const created = io(API_URL, {
    transports: ["websocket"],
    autoConnect: true,
    withCredentials: true,
    auth: token ? { token } : undefined, // сервер читает token в handshake.auth.token
  });

  // и приводим тип результата один раз здесь
  socket = created as Socket<ServerToClientEvents, ClientToServerEvents>;

  if (userId) {
    socket.on("connect", () => {
      socket?.emit("join", userId);
    });
  }

  return socket;
}

// Текущий сокет (может быть null, если не подключен) 
export function getSocket() {
  return socket;
}

// Аккуратно закрыть соединение 
export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
