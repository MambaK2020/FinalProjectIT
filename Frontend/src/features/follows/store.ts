import { create } from "zustand";
import { api } from "@/api/client";
import { FOLLOW_API } from "@/features/follows/api";

// Глобальное состояние для счётчика "сколько людей Я читаю" (following).

type FollowStore = {
  myFollowingCount: number;
  setMyFollowingCount: (n: number) => void;
  incMyFollowing: (delta: number) => void;
  refresh: (meId: string) => Promise<void>;
  reset: () => void;
};

export const useFollows = create<FollowStore>((set) => ({
  myFollowingCount: 0,

  setMyFollowingCount: (n) =>
    set({ myFollowingCount: Math.max(0, Number.isFinite(n) ? n : 0) }),

  incMyFollowing: (delta) =>
    set((s) => ({
      myFollowingCount: Math.max(0, s.myFollowingCount + (Number(delta) || 0)),
    })),

  reset: () => set({ myFollowingCount: 0 }),

  //
  //     Подтянуть актуальный счётчик с бэка.
  //     Сначала пробуем /state (где ожидаем followingCount),
  //     если такого эндпоинта нет — fallback: берём длину списка /following.
  refresh: async (meId: string) => {
    if (!meId) return;

    // 1) основной путь — /api/follows/:id/state
    try {
      const { data } = await api.get<{ followingCount?: number }>(
        FOLLOW_API.state(meId)
      );
      const n = Number(data?.followingCount);
      if (Number.isFinite(n)) {
        set({ myFollowingCount: Math.max(0, n) });
        return;
      }
    } catch {
      // молча пробуем запасной вариант
    }

    // 2) запасной путь — /api/follows/:id/following (и считаем items.length)
    try {
      const { data } = await api.get<{ items?: unknown[] }>(
        FOLLOW_API.following(meId)
      );
      const n = Array.isArray(data?.items) ? data.items.length : 0;
      set({ myFollowingCount: Math.max(0, n) });
    } catch {
      // если и это не получилось — оставляем старое значение
    }
  },
}));
