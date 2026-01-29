import {
  useEffect,
  useMemo,
  useRef,
  useState,
  FormEvent,
  useCallback,
} from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import Footer from "@/features/components/Footer/Footer";
import css from "./Messages.module.css";
import { useAuth } from "@/features/auth/store";
import { avatarFallback } from "@/constants/fallback";
import { connectSocket } from "@/features/socket/client";

// Типы 
type MiniUser = { id: string; name: string; avatar?: string };
type MessageDTO = {
  id: string;
  sender: string;
  receiver: string;
  text: string;
  createdAt: string;
};

type RecentItem = {
  user: MiniUser; // собеседник
  lastText: string;
  createdAt: string;
};

type ListResp = {
  items: MessageDTO[];
  page: number;
  limit: number;
  total: number;
  hasMore: boolean;
};

type RecentResp = { items: RecentItem[] };

// формат «2 wk / 3 h / 5 m» 
function fromNow(iso: string) {
  const t = new Date(iso).getTime();
  const s = Math.max(1, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo`;
  const y = Math.floor(mo / 12);
  return `${y}y`;
}

export default function Messages() {
  const me = useAuth((s) => s.user);
  const token = useAuth((s) => s.token);
  const myId = me?.id ?? "";

  const location = useLocation();
  const [sp, setSp] = useSearchParams();
  const activeId = sp.get("to") ?? "";

  const [recent, setRecent] = useState<RecentItem[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);

  const [msgs, setMsgs] = useState<MessageDTO[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const scrollerRef = useRef<HTMLDivElement | null>(null);

 // подключение сокета 
  useEffect(() => {
    if (!token || !myId) return;
    const io = connectSocket(token);

    // на всякий случай ещё «join», хотя сервер подкинет в комнату по JWT
    io.on("connect", () => {
      io.emit("join", myId);
    });

    // входящие сообщения
    io.on("receiveMessage", (m: MessageDTO) => {
      // если это текущий диалог — дорисовываем в поток
      if (m.sender === activeId || m.receiver === activeId) {
        setMsgs((prev) => [...prev, m]);
        // автоскролл
        requestAnimationFrame(() => {
          scrollerRef.current?.scrollTo({ top: 999999, behavior: "smooth" });
        });
      }
      // обновим «recent»
      fetchRecent();
    });

    return () => {
      io.off("receiveMessage");
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, myId, activeId]);

  /** подтянуть список диалогов (левый столбец) */
  const fetchRecent = useCallback(async () => {
    if (!myId) return;
    try {
      setLoadingRecent(true);
      const { data } = await api.get<RecentResp>("/api/messages/recent");
      setRecent(data.items ?? []);
    } catch {
      // тихо
    } finally {
      setLoadingRecent(false);
    }
  }, [myId]);

// история активного чата 
  const fetchThread = useCallback(async (partnerId: string) => {
    if (!partnerId) return;
    try {
      setLoadingMsgs(true);
      setError(null);
      const { data } = await api.get<ListResp>(`/api/messages/${partnerId}`, {
        params: { page: 1, limit: 50 },
      });
      setMsgs(data.items ?? []);
      // автоскролл вниз после подгрузки
      requestAnimationFrame(() => {
        scrollerRef.current?.scrollTo({ top: 999999 });
      });
    } catch (e) {
      const msg = isAxiosError(e)
        ? (e.response?.data?.message ?? e.message)
        : "Failed to load chat";
      setError(msg);
    } finally {
      setLoadingMsgs(false);
    }
  }, []);

 // первичная загрузка + рефетчи 
  useEffect(() => {
    fetchRecent();
  }, [fetchRecent]);

  useEffect(() => {
    if (activeId) fetchThread(activeId);
  }, [activeId, fetchThread]);

// отправка сообщения 
  async function onSend(e: FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || sending || !activeId) return;
    try {
      setSending(true);
      setText("");

      // оптимистично дорисуем
      const optimistic: MessageDTO = {
        id: `tmp-${Date.now()}`,
        sender: myId,
        receiver: activeId,
        text: trimmed,
        createdAt: new Date().toISOString(),
      };
      setMsgs((prev) => [...prev, optimistic]);
      requestAnimationFrame(() => {
        scrollerRef.current?.scrollTo({ top: 999999, behavior: "smooth" });
      });

      await api.post(`/api/messages/${activeId}`, { text: trimmed });
      // реальный придёт по socket: receiveMessage/messageSent
    } catch {
      setText(trimmed); // вернём текст в поле
    } finally {
      setSending(false);
      fetchRecent();
    }
  }

  const partner: MiniUser | undefined = useMemo(() => {
    if (!activeId) return undefined;
    const hit = recent.find((r) => r.user.id === activeId)?.user;
    return hit ?? undefined;
  }, [recent, activeId]);

  function openChat(userId: string) {
    setSp({ to: userId });
  }

  return (
    <div className={css.shell}>
      <Sidebar />

      <main className={css.main}>
        <div className={css.container}>
          {/* левый столбец: список диалогов */}
          <aside className={css.left}>
            <h1 className={css.title}>Messages</h1>

            <div className={css.leftInner}>
              {loadingRecent ? (
                <div className={css.muted}>Loading…</div>
              ) : recent.length === 0 ? (
                <div className={css.muted}>
                  No chats yet. Open user profile and press <b>Message</b>.
                </div>
              ) : (
                <ul className={css.threadList}>
                  {recent.map((th) => (
                    <li
                      key={th.user.id}
                      className={`${css.threadRow} ${activeId === th.user.id ? css.active : ""}`}
                      onClick={() => openChat(th.user.id)}
                    >
                      <img
                        className={css.threadAvatar}
                        src={th.user.avatar || avatarFallback}
                        alt={th.user.name}
                        onError={(e) => (e.currentTarget.src = avatarFallback)}
                      />
                      <div className={css.threadMeta}>
                        <div className={css.threadTop}>
                          <span className={css.threadName}>{th.user.name}</span>
                          <span className={css.time}>
                            {fromNow(th.createdAt)}
                          </span>
                        </div>
                        <div className={css.threadLast} title={th.lastText}>
                          {th.lastText}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className={css.footerLinks}>
              <Link to="/search" className={css.link}>
                Search users
              </Link>
            </div>
          </aside>

          {/* правый столбец: окно чата */}
          <section className={css.right}>
            {!activeId ? (
              <div className={css.empty}>Choose a user to start chatting</div>
            ) : (
              <div className={css.chatCard}>
                {/* header чата */}
                <header className={css.chatHeader}>
                  <div className={css.chatPartner}>
                    <img
                      className={css.partnerAvatar}
                      src={partner?.avatar || avatarFallback}
                      alt={partner?.name || "user"}
                      onError={(e) => (e.currentTarget.src = avatarFallback)}
                    />
                    <div>
                      <div className={css.partnerName}>
                        {partner?.name || "user"}
                      </div>
                      <div className={css.partnerSub}>view profile →</div>
                    </div>
                  </div>
                  {partner?.id && (
                    <Link
                      className={css.viewBtn}
                      to={`/user/${partner.id}`}
                      state={{ from: location }}
                    >
                      View profile
                    </Link>
                  )}
                </header>

                {/* поток сообщений */}
                <div ref={scrollerRef} className={css.stream}>
                  {loadingMsgs && <div className={css.center}>Loading…</div>}
                  {error && <div className={css.err}>{error}</div>}
                  {!loadingMsgs && msgs.length === 0 && (
                    <div className={css.centerMuted}>No messages yet</div>
                  )}

                  {msgs.map((m) => {
                    const mine = m.sender === myId;
                    return (
                      <div
                        key={m.id}
                        className={`${css.bubbleRow} ${mine ? css.rightAlign : ""}`}
                      >
                        <div
                          className={`${css.bubble} ${mine ? css.mine : css.theirs}`}
                        >
                          {m.text}
                        </div>
                        <div className={css.bubbleTime}>
                          {fromNow(m.createdAt)}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* инпут */}
                <form className={css.inputRow} onSubmit={onSend}>
                  <input
                    className={css.input}
                    placeholder="Write message"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    maxLength={5000}
                  />
                  <button
                    className={css.sendBtn}
                    type="submit"
                    disabled={!text.trim() || sending}
                  >
                    Send
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>

        <Footer />
      </main>
    </div>
  );
}
