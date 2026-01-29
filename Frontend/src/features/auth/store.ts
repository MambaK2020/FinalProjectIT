
import { create } from "zustand";
import { api } from "@/api/client";

type User = {
  id: string; name: string; email: string;
  fullName?: string; avatar?: string; bio?: string;
};

type AuthState = {
  token: string | null;
  user: User | null;
  ready: boolean;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, fullName?: string) => Promise<void>;
  logout: () => void;
  restore: () => Promise<void>;
  updateUser: (u: User) => void;
};

export const useAuth = create<AuthState>((set, get) => ({
  token: localStorage.getItem("token"),
  user: null,
  ready: false,
  loading: false,

  async login(email, password) {
    set({ loading: true });
    const { data } = await api.post<{ token: string; user: User }>("/api/auth/login", { email, password });
    localStorage.setItem("token", data.token);
    set({ token: data.token, user: data.user, loading: false, ready: true });
  },

  async register(name, email, password, fullName) {
    set({ loading: true });
    const { data } = await api.post<{ token: string; user: User }>("/api/auth/register", { name, email, password, fullName });
    localStorage.setItem("token", data.token);
    set({ token: data.token, user: data.user, loading: false, ready: true });
  },

  logout() {
    localStorage.removeItem("token");
    set({ token: null, user: null, ready: true });
  },

  async restore() {
    const token = get().token;
    if (!token) { set({ ready: true }); return; }
    try {
      const { data } = await api.get<{ user: User }>("/api/auth/me");
      set({ user: data.user, ready: true });
    } catch {
      localStorage.removeItem("token");
      set({ token: null, user: null, ready: true });
    }
  },

  updateUser(u) { set({ user: u }); },
}));
