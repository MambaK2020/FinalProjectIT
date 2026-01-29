import { create } from "zustand";
import type { UserDTO } from "@/types/dto";
import { loginApi, meApi } from "@/api/auth";
import { setAuthToken } from "@/api/client";

type AuthState = {
  user: UserDTO | null;
  token: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  restore: () => Promise<void>;
};

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  token: localStorage.getItem("token"),

  async login(email, password) {
    const { token, user } = await loginApi(email, password);
    setAuthToken(token);
    set({ token, user });
  },

  logout() {
    setAuthToken(null);
    set({ token: null, user: null });
  },

  async restore() {
    const t = get().token;
    if (!t) return;
    try {
      const user = await meApi();
      set({ user });
    } catch {
      setAuthToken(null);
      set({ token: null, user: null });
    }
  },
}));
