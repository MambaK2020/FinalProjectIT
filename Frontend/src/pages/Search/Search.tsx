import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import Footer from "@/features/components/Footer/Footer";
import Drawer from "@/features/components/Drawer/Drawer";
import css from "./Search.module.css";

import type { PostItem } from "@/types/dto";
import { getPostId } from "@/types/dto";
import { avatarFallback, postFallback } from "@/constants/fallback";

// Типы ответа бекенда 
type UserHit = {
  id: string;
  name: string;
  fullName?: string;
  avatar?: string;
};

type Author = { _id: string; name: string; avatar?: string };
type ExplorePost = PostItem & { author?: Author };

// «недавние пользователи» (localStorage) 
type RecentUser = Pick<UserHit, "id" | "name" | "avatar">;
const RECENT_KEY = "recent-users";

function loadRecent(): RecentUser[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? (JSON.parse(raw) as RecentUser[]) : [];
  } catch {
    return [];
  }
}
function pushRecent(u: RecentUser) {
  try {
    const arr = loadRecent().filter((x) => x.id !== u.id);
    arr.unshift(u);
    localStorage.setItem(RECENT_KEY, JSON.stringify(arr.slice(0, 8)));
  } catch {
    /* ignore */
  }
}

// Простой debounce через timeout в эффекте */
function useDebounced(value: string, ms = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

export default function Search() {
  const location = useLocation();

  const [panelOpen, setPanelOpen] = useState(false);

  const [q, setQ] = useState("");
  const debouncedQ = useDebounced(q.trim(), 350);

  const [users, setUsers] = useState<UserHit[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  const [explore, setExplore] = useState<ExplorePost[]>([]);
  const [loadingExplore, setLoadingExplore] = useState(true);

  const [error, setError] = useState<string | null>(null);

  // недавние
  const [recent, setRecent] = useState<RecentUser[]>(() => loadRecent());

  // Подтянем Explore один раз 
  useEffect(() => {
    (async () => {
      try {
        setLoadingExplore(true);
        setError(null);

        try {
          const { data } = await api.get<{ items: ExplorePost[] }>(
            "/api/search/explore",
            { params: { limit: 30 } }
          );
          setExplore(data.items ?? []);
        } catch {
          const { data } = await api.get<{ items: ExplorePost[] }>(
            "/api/posts",
            { params: { limit: 30 } }
          );
          setExplore(data.items ?? []);
        }
      } catch (e) {
        const msg = isAxiosError(e)
          ? e.response?.data?.message ?? e.message
          : "Failed to load explore";
        setError(msg);
      } finally {
        setLoadingExplore(false);
      }
    })();
  }, []);

  //Ищем пользователей при вводе 
  useEffect(() => {
    (async () => {
      if (debouncedQ.length < 2) {
        setUsers([]);
        setLoadingUsers(false);
        return;
      }
      try {
        setLoadingUsers(true);
        setError(null);
        const { data } = await api.get<{ items: UserHit[] }>(
          "/api/search/users",
          { params: { q: debouncedQ, limit: 20 } }
        );
        setUsers(data.items ?? []);
      } catch (e) {
        const msg = isAxiosError(e)
          ? e.response?.data?.message ?? e.message
          : "Search failed";
        setError(msg);
      } finally {
        setLoadingUsers(false);
      }
    })();
  }, [debouncedQ]);

  const hasQuery = useMemo(() => debouncedQ.length >= 2, [debouncedQ]);

  function onOpenUser(u: UserHit) {
    pushRecent({ id: u.id, name: u.name, avatar: u.avatar });
    setRecent(loadRecent());
  }

  return (
    <div className={css.shell}>
      <Sidebar />

      <main className={css.main}>
        <div className={css.container}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button
              className={css.menuBtn}
              type="button"
              onClick={() => setPanelOpen(true)}
              aria-label="Open panel"
              title="Open panel"
            >
              ☰
            </button>
            <h1 className={css.title}>Search</h1>
          </div>

          <div className={css.searchBox}>
            <input
              className={css.input}
              type="search"
              placeholder="Search users by name or username…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
              aria-label="Search users"
            />
            {q && (
              <button
                className={css.clearBtn}
                type="button"
                onClick={() => setQ("")}
                aria-label="Clear"
                title="Clear"
              >
                ⨯
              </button>
            )}
          </div>

          {error && <div className={css.error}>{error}</div>}

          {/* ===== USERS ===== */}
          <section className={css.usersSection}>
            <h2 className={css.sectionTitle}>Users</h2>
            {loadingUsers && <div className={css.muted}>Searching…</div>}
            {!loadingUsers && hasQuery && users.length === 0 && (
              <div className={css.muted}>No users found</div>
            )}

            <ul className={css.usersList}>
              {users.map((u) => (
                <li key={u.id} className={css.userRow}>
                  <Link
                    className={css.userLink}
                    to={`/user/${u.id}`}
                    onClick={() => onOpenUser(u)}
                  >
                    <img
                      className={css.userAvatar}
                      src={u.avatar || avatarFallback}
                      alt={u.name}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = avatarFallback;
                      }}
                    />
                    <div className={css.userMeta}>
                      <div className={css.userName}>{u.name}</div>
                      {u.fullName && (
                        <div className={css.userFull}>{u.fullName}</div>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          {/* ===== EXPLORE GRID ===== */}
          <section className={css.exploreSection}>
            <h2 className={css.sectionTitle}>Explore</h2>
            {loadingExplore && <div className={css.muted}>Loading…</div>}

            <div className={css.grid}>
              {explore.map((p) => {
                const id = getPostId(p);
                if (!id) return null;
                return (
                  <Link
                    key={id}
                    to={`/post/${id}`}
                    className={css.tile}
                    title={p.description || ""}
                    aria-label={p.description || "Open post"}
                    state={{ backgroundLocation: location }}
                  >
                    <img
                      className={css.tileImg}
                      src={p.image || postFallback}
                      alt={p.description || "post"}
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src = postFallback;
                      }}
                    />
                  </Link>
                );
              })}
            </div>
          </section>
        </div>

        <Footer />
      </main>

      {/* мини-панель как в макете: поиск + recent */}
      <Drawer open={panelOpen} onClose={() => setPanelOpen(false)} title="Search" width={360}>
        <div style={{ display: "grid", gap: 12 }}>
          <div>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search users…"
              aria-label="Search users"
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid #ddd",
                outline: "none",
              }}
            />
          </div>

          <div>
            <h3 style={{ margin: "0 0 8px", fontSize: 14, fontWeight: 700 }}>
              Recent
            </h3>
            {recent.length === 0 ? (
              <div style={{ color: "#777", fontSize: 14 }}>No recent users</div>
            ) : (
              <ul
                style={{
                  listStyle: "none",
                  padding: 0,
                  margin: 0,
                  display: "grid",
                  gap: 8,
                }}
              >
                {recent.slice(0, 8).map((u) => (
                  <li key={`r-${u.id}`}>
                    <Link
                      to={`/user/${u.id}`}
                      onClick={() => setPanelOpen(false)}
                      style={{
                        textDecoration: "none",
                        color: "inherit",
                        display: "grid",
                        gridTemplateColumns: "36px 1fr",
                        gap: 8,
                        alignItems: "center",
                        padding: "6px 4px",
                      }}
                    >
                      <img
                        src={u.avatar || avatarFallback}
                        onError={(e) => (e.currentTarget.src = avatarFallback)}
                        alt={u.name}
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 999,
                          objectFit: "cover",
                          border: "1px solid #eee",
                        }}
                      />
                      <div style={{ fontSize: 14 }}>{u.name}</div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </Drawer>
    </div>
  );
}
