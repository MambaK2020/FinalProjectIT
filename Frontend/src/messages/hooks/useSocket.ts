import { useEffect, useRef } from "react";
import { io, type Socket } from "socket.io-client";
import type { MessageDTO } from "@/types/dto.ts"

type S2C = { receiveMessage: (m: MessageDTO) => void; messageSent: (m: MessageDTO) => void };
type C2S = { join: (userId: string) => void };

export function useSocket(token: string | null, userId?: string) {
  const ref = useRef<Socket<S2C, C2S> | null>(null);
  useEffect(() => {
    if (!token) return;
    const s = io(import.meta.env.VITE_API_URL ?? "http://localhost:3000", {
      withCredentials: true, auth: { token }
    });
    if (userId) s.emit("join", userId);
    ref.current = s;
    return () => { s.disconnect(); ref.current = null; };
  }, [token, userId]);
  return ref;
}
