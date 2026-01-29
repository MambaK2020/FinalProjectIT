import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import Footer from "@/features/components/Footer/Footer";
import css from "./Explore.module.css";

import type { PostItem } from "@/types/dto";
import { getPostId } from "@/types/dto";
import { avatarFallback, postFallback } from "@/constants/fallback";

type Author = { _id: string; name: string; avatar?: string };
type ExplorePost = PostItem & { author?: Author };

function shuffle<T>(arr: T[]): T[] {
  return [...arr].sort(() => Math.random() - 0.5);
}

export default function Explore() {
  const location = useLocation();
  const [items, setItems] = useState<ExplorePost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      setLoading(true);
      setError(null);

      // 1) если есть спец. эндпоинт — используем его
      try {
        const { data } = await api.get<{ items: ExplorePost[] }>(
          "/api/search/explore",
          { params: { limit: 48 } }
        );
        setItems(shuffle(data.items ?? []));
      } catch {
        // 2) fallback: обычный список постов
        const { data } = await api.get<{ items: ExplorePost[] }>("/api/posts", {
          params: { limit: 48 },
        });
        setItems(shuffle(data.items ?? []));
      }
    } catch (e) {
      const msg = isAxiosError(e)
        ? e.response?.data?.message ?? e.message
        : "Failed to load Explore";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className={css.shell}>
      <Sidebar />

      <main className={css.main}>
        <div className={css.container}>
          <div className={css.bar}>
            <h1 className={css.title}>Explore</h1>
            <button className={css.refresh} onClick={load} disabled={loading}>
              {loading ? "Loading…" : "Refresh"}
            </button>
          </div>

          {error && <div className={css.error}>{error}</div>}
          {loading && <div className={css.center}>Loading…</div>}
          {!loading && items.length === 0 && (
            <div className={css.center}>No posts yet</div>
          )}

          <div className={css.grid}>
            {items.map((p) => {
              const id = getPostId(p);
              if (!id) return null;

              const imgSrc = p.image || postFallback;
              const authName = p.author?.name;
              const authAvatar = p.author?.avatar || avatarFallback;

              return (
                <Link
                  key={id}
                  to={`/post/${id}`}
                  className={css.tile}
                  title={p.description || ""}
                  aria-label={p.description || "Open post"}
                  state={{ backgroundLocation: location }} // модалка
                >
                  <img
                    className={css.img}
                    src={imgSrc}
                    alt={p.description || "post"}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = postFallback;
                    }}
                  />
                  {authName && (
                    <div className={css.overlay}>
                      <img
                        className={css.avatar}
                        src={authAvatar}
                        alt={authName}
                        onError={(e) => {
                          e.currentTarget.src = avatarFallback;
                        }}
                      />
                      <span className={css.author}>{authName}</span>
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        </div>

        <Footer />
      </main>
    </div>
  );
}
