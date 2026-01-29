import { useEffect, useState } from "react";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import Footer from "@/features/components/Footer/Footer";
import css from "./Main.module.css";

import PostCard, {
  type PostFeedItem,
} from "@/features/components/PostCard/PostCard";

// общий тип поста и helper — из одного места
import type { PostItem } from "@/types/dto";
import { getPostId } from "@/types/dto";

/** Автор, который приходит вместе с постом с бэка */
type Author = { _id: string; name: string; avatar?: string };

/** Пост в ответе API (id может быть _id или id) */
type ApiPost = PostItem & { author?: Author };

/** Нормализация под PostCard: нужен _id и author */
function toFeedItem(p: ApiPost): PostFeedItem | null {
  const id = getPostId(p);
  if (!id || !p.author?._id) return null; // пропускаем «битые» посты

  return {
    _id: id,
    image: p.image,
    description: p.description,
    createdAt: p.createdAt,
    author: p.author,
    // likesCount / commentsPreview можно добавить, если бэк их пришлёт
  };
}

export default function Main() {
  const [items, setItems] = useState<PostFeedItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const ac = new AbortController();

    (async () => {
      try {
        setLoading(true);
        setError(null);

        const { data } = await api.get<{ items: ApiPost[] }>("/api/posts", {
          signal: ac.signal,
        });

        const safe = (data.items ?? [])
          .map(toFeedItem)
          .filter(Boolean) as PostFeedItem[];

        setItems(safe);
      } catch (e) {
        if ((e as { name?: string })?.name === "CanceledError") return;
        const msg = isAxiosError(e)
          ? (e.response?.data?.message ?? e.message)
          : "Failed to load feed";
        setError(msg);
      } finally {
        setLoading(false);
      }
    })();

    return () => ac.abort();
  }, []);

  if (loading) return <div className={css.center}>Loading…</div>;
  if (error)
    return (
      <div className={css.center} style={{ color: "crimson" }}>
        {error}
      </div>
    );

  return (
    <div className={css.shell}>
      <Sidebar />
      <main className={css.main}>
        {items.length === 0 ? (
          <div className={css.center}>No posts yet</div>
        ) : (
          // оставляю .grid, чтобы не ломать твои стили контейнера
          <div className={css.grid}>
            {items.map((p) => (
              <PostCard
                key={p._id}
                post={p}
                onDeleted={(id) =>
                  setItems((prev) =>
                    prev.filter((x) =>
                      x._id === undefined ? true : x._id !== id
                    )
                  )
                }
              />
            ))}
          </div>
        )}
        <Footer />
      </main>
    </div>
  );
}
