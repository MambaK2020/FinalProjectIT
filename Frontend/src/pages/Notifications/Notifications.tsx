import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import Footer from "@/features/components/Footer/Footer";
import Drawer from "@/features/components/Drawer/Drawer";
import css from "./Notifications.module.css";
import { avatarFallback } from "@/constants/fallback";

//Типы (совместимые с бэком) 
type NotificationType = "like" | "comment" | "follow" | "message" | "system";

type MiniUser = {
  _id: string;
  name?: string;
  avatar?: string;
};

type NotificationDTO = {
  _id: string;
  type: NotificationType;
  isRead?: boolean;
  recipient?: string;
  actor?: MiniUser;
  post?: string;
  comment?: string;
  message?: string;
  text?: string;
  createdAt?: string;
};

type ListResp = {
  items?: NotificationDTO[];
  page?: number;
  limit?: number;
  total?: number;
  hasMore?: boolean;
  unreadCount?: number;
};

//Вспомогалки 
function fromNow(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso).getTime();
  const s = Math.max(1, Math.floor((Date.now() - d) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const dd = Math.floor(h / 24);
  if (dd < 30) return `${dd}d`;
  const mo = Math.floor(dd / 30);
  if (mo < 12) return `${mo}mo`;
  const y = Math.floor(mo / 12);
  return `${y}y`;
}

function textFor(n: NotificationDTO): string {
  const who = n.actor?.name || "Someone";
  switch (n.type) {
    case "like":
      return `${who} liked your post`;
    case "comment":
      return `${who} commented on your post`;
    case "follow":
      return `${who} started following you`;
    case "message":
      return `${who} sent you a message`;
    default:
      return n.text || "Notification";
  }
}

function linkFor(n: NotificationDTO): string | undefined {
  switch (n.type) {
    case "like":
    case "comment":
      return n.post ? `/post/${n.post}` : undefined;
    case "follow":
      return n.actor?._id ? `/user/${n.actor._id}` : undefined;
    case "message":
      return n.actor?._id ? `/messages?to=${n.actor._id}` : undefined;
    default:
      return undefined;
  }
}

function dataMessage(e: unknown): string | undefined {
  if (!isAxiosError(e)) return undefined;
  const m = e.response?.data?.message;
  return typeof m === "string" ? m : undefined;
}

export default function Notifications() {
  const location = useLocation();

  const [items, setItems] = useState<NotificationDTO[]>([]);
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [hasMore, setHasMore] = useState(false);
  const [onlyUnread, setOnlyUnread] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // drawer
  const [panelOpen, setPanelOpen] = useState(false);

  // первичная загрузка и перезагрузка при смене фильтра 
  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const { data } = await api.get<ListResp>("/api/notifications", {
          params: { page: 1, limit, onlyUnread },
        });
        setItems(data.items ?? []);
        setPage(1);
        setHasMore(Boolean(data.hasMore));
      } catch (e) {
        setError(dataMessage(e) ?? "Failed to load notifications");
      } finally {
        setLoading(false);
      }
    })();
  }, [onlyUnread, limit]);

  // подгрузка следующей страницы 
  async function loadMore() {
    if (loadingMore || !hasMore) return;
    try {
      setLoadingMore(true);
      const next = page + 1;
      const { data } = await api.get<ListResp>("/api/notifications", {
        params: { page: next, limit, onlyUnread },
      });
      setItems((prev) => [...prev, ...(data.items ?? [])]);
      setPage(next);
      setHasMore(Boolean(data.hasMore));
    } finally {
      setLoadingMore(false);
    }
  }

  // Пометить одно уведомление прочитанным 
  async function markRead(id: string) {
    setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    try {
      await api.patch(`/api/notifications/${id}/read`);
    } catch {
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: false } : n)));
    }
  }

  //Удалить одно уведомление 
  async function removeOne(id: string) {
    const snapshot = items;
    setItems((prev) => prev.filter((n) => n._id !== id));
    try {
      await api.delete(`/api/notifications/${id}`);
    } catch {
      setItems(snapshot); // откат
    }
  }

 // Пометить все прочитанными 
  async function markAll() {
    const snapshot = items;
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await api.patch("/api/notifications/read-all");
    } catch {
      setItems(snapshot);
    }
  }

  const unreadCount = useMemo(
    () => items.reduce((acc, n) => acc + (n.isRead ? 0 : 1), 0),
    [items]
  );

  if (loading) return <div className={css.center}>Loading…</div>;
  if (error)   return <div className={css.center} style={{ color: "crimson" }}>{error}</div>;

  // для мини-панели возьмём топ-6 непрочитанных
  const mini = items.filter((n) => !n.isRead).slice(0, 6);

  return (
    <div className={css.shell}>
      <Sidebar />

      <main className={css.main}>
        <div className={css.header}>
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
            <h1 className={css.title}>Notifications</h1>
          </div>

          <div className={css.tools}>
            <label className={css.chk}>
              <input
                type="checkbox"
                checked={onlyUnread}
                onChange={(e) => setOnlyUnread(e.target.checked)}
              />
              <span>Only unread</span>
            </label>
            <button
              className={css.secondary}
              onClick={markAll}
              disabled={items.length === 0 || unreadCount === 0}
              title="Mark all as read"
            >
              Mark all read
            </button>
          </div>
        </div>

        {items.length === 0 ? (
          <div className={css.empty}>No notifications</div>
        ) : (
          <ul className={css.list}>
            {items.map((n) => {
              const href = linkFor(n);

              const content = (
                <>
                  <img
                    className={css.avatar}
                    src={n.actor?.avatar || avatarFallback}
                    alt={n.actor?.name || "user"}
                    onError={(e) => { e.currentTarget.src = avatarFallback; }}
                  />
                  <div className={css.body}>
                    <div className={css.text}>
                      <strong>{n.actor?.name || "Someone"}</strong>{" "}
                      <span>{textFor(n)}</span>
                    </div>
                    <div className={css.meta}>
                      <span className={css.type}>{n.type}</span>
                      <span className={css.dot}>•</span>
                      <span className={css.time}>{fromNow(n.createdAt)}</span>
                    </div>
                  </div>
                </>
              );

              return (
                <li key={n._id} className={`${css.item} ${n.isRead ? "" : css.unread}`}>
                  {href ? (
                    <Link
                      to={href}
                      className={css.link}
                      onClick={() => markRead(n._id)}
                      state={href.startsWith("/post/") ? { backgroundLocation: location } : undefined}
                    >
                      {content}
                    </Link>
                  ) : (
                    <div className={css.link} onClick={() => markRead(n._id)}>
                      {content}
                    </div>
                  )}

                  <div className={css.actions}>
                    {!n.isRead && (
                      <button
                        className={css.secondary}
                        onClick={() => markRead(n._id)}
                        title="Mark as read"
                      >
                        Read
                      </button>
                    )}
                    <button
                      className={css.danger}
                      onClick={() => removeOne(n._id)}
                      title="Delete"
                    >
                      Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {hasMore && (
          <div className={css.moreBox}>
            <button className={css.moreBtn} onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? "Loading…" : "Load more"}
            </button>
          </div>
        )}

        <Footer />
      </main>

      {/* выезжающая мини-панель слева (как в макете) */}
      <Drawer open={panelOpen} onClose={() => setPanelOpen(false)} title="Notifications" width={320}>
        <h3 style={{ margin: "4px 0 8px", fontWeight: 700, fontSize: 14 }}>New</h3>
        {mini.length === 0 && <div style={{ color: "#777", fontSize: 14 }}>No new notifications</div>}
        <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
          {mini.map((n) => {
            const href = linkFor(n);
            const row = (
              <div style={{ display: "grid", gridTemplateColumns: "36px 1fr", gap: 8, alignItems: "center" }}>
                <img
                  src={n.actor?.avatar || avatarFallback}
                  onError={(e) => (e.currentTarget.src = avatarFallback)}
                  alt={n.actor?.name || "user"}
                  style={{ width: 32, height: 32, borderRadius: 999, objectFit: "cover", border: "1px solid #eee" }}
                />
                <div style={{ fontSize: 13, lineHeight: 1.25 }}>
                  <b>{n.actor?.name || "Someone"}</b> — {textFor(n)}
                  <div style={{ color: "#888", fontSize: 12 }}>{fromNow(n.createdAt)}</div>
                </div>
              </div>
            );
            return (
              <li key={`mini-${n._id}`}>
                {href ? (
                  <Link
                    to={href}
                    onClick={() => {
                      markRead(n._id);
                      setPanelOpen(false);
                    }}
                    state={href.startsWith("/post/") ? { backgroundLocation: location } : undefined}
                    style={{ textDecoration: "none", color: "inherit", display: "block", padding: "6px 4px" }}
                  >
                    {row}
                  </Link>
                ) : (
                  <div onClick={() => { markRead(n._id); setPanelOpen(false); }} style={{ padding: "6px 4px", cursor: "pointer" }}>
                    {row}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Drawer>
    </div>
  );
}
