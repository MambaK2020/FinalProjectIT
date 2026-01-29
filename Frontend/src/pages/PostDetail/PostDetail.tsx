import { useEffect, useMemo, useState, FormEvent } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import Footer from "@/features/components/Footer/Footer";
import css from "./PostDetail.module.css";
import { Heart, Trash2, MoreHorizontal } from "lucide-react";
import { useAuth } from "@/features/auth/store";
import ActionSheet from "@/features/components/ActionSheet/ActionSheet";
import { avatarFallback, postFallback } from "@/constants/fallback";

const SITE_ORIGIN =
  (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, "") ||
  window.location.origin;

type Author = { _id: string; name: string; fullName?: string; avatar?: string };
type PostDTO = {
  _id: string;
  image: string;
  description?: string;
  createdAt?: string;
  author: Author;
};

type LikeItem = {
  _id: string;
  user: { _id: string; name?: string; avatar?: string };
};
type LikesResp = { count: number; items: LikeItem[] };

type CommentDTO = {
  _id: string;
  text: string;
  createdAt?: string;
  user: { _id: string; name?: string; avatar?: string };
};
type CommentsResp = { items: CommentDTO[]; count: number };

function fmtDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleString();
}

export default function PostDetail() {
  const { id } = useParams<{ id: string }>();
  const nav = useNavigate();
  const location = useLocation();
  const me = useAuth((s) => s.user);
  const myId = me?.id ?? "";

  const [loading, setLoading] = useState(true);
  const [post, setPost] = useState<PostDTO | null>(null);
  const [likes, setLikes] = useState<LikesResp>({ count: 0, items: [] });
  const [comments, setComments] = useState<CommentDTO[]>([]);
  const [commentText, setCommentText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // меню «три точки»
  const [sheetOpen, setSheetOpen] = useState(false);

  const iLikeThis = useMemo(
    () => likes.items.some((l) => l.user?._id === myId),
    [likes.items, myId]
  );

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        setLoading(true);
        setError(null);

        const [postResp, likesResp, cmtsResp] = await Promise.all([
          api.get<{ post: PostDTO }>(`/api/posts/${id}`),
          api.get<LikesResp>(`/api/likes/${id}`),
          api.get<CommentsResp>(`/api/comments/post/${id}`),
        ]);

        setPost(postResp.data.post);
        setLikes(likesResp.data);
        setComments(cmtsResp.data.items);
      } catch (e) {
        const msg = isAxiosError(e)
          ? typeof e.response?.data?.message === "string"
            ? e.response.data.message
            : e.message
          : "Failed to load post";
        setError(msg);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  async function toggleLike() {
    if (!id || !myId || busy) return;
    setBusy(true);

    const wasLiked = iLikeThis;
    setLikes((prev) =>
      wasLiked
        ? {
            count: Math.max(0, prev.count - 1),
            items: prev.items.filter((l) => l.user?._id !== myId),
          }
        : {
            count: prev.count + 1,
            items: [...prev.items, { _id: "optimistic", user: { _id: myId } }],
          }
    );

    try {
      if (wasLiked) await api.delete(`/api/likes/${id}`);
      else await api.post(`/api/likes/${id}`);
    } catch {
      // откат
      setLikes((prev) =>
        wasLiked
          ? {
              count: prev.count + 1,
              items: [...prev.items, { _id: "rollback", user: { _id: myId } }],
            }
          : {
              count: Math.max(0, prev.count - 1),
              items: prev.items.filter((l) => l.user?._id !== myId),
            }
      );
    } finally {
      setBusy(false);
    }
  }

  async function sendComment(e: FormEvent) {
    e.preventDefault();
    if (!id || !commentText.trim() || busy) return;
    setBusy(true);
    try {
      const { data } = await api.post<{ comment: CommentDTO }>(
        `/api/comments/${id}`,
        { text: commentText.trim() }
      );
      setComments((prev) => [...prev, data.comment]);
      setCommentText("");
    } catch {
      /* noop */
    } finally {
      setBusy(false);
    }
  }

  async function deletePost() {
    if (!id || !post || post.author?._id !== myId || busy) return;
    setBusy(true);
    try {
      await api.delete(`/api/posts/${id}`);
      nav("/me");
    } catch (e) {
      const msg = isAxiosError(e)
        ? e.response?.data?.message || e.message
        : "Failed to delete post";
      alert(msg);
    } finally {
      setBusy(false);
    }
  }

  async function deleteComment(commentId: string) {
    if (!commentId || busy) return;
    setBusy(true);
    try {
      await api.delete(`/api/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
    } catch {
      /* noop */
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className={css.center}>Loading…</div>;
  if (error)
    return (
      <div className={css.center} style={{ color: "crimson" }}>
        {error}
      </div>
    );
  if (!post) return <div className={css.center}>Post not found</div>;

  // Элементы меню
  const sheetItems = [
    ...(post.author?._id === myId
      ? [
          {
            label: "Delete",
            onClick: deletePost,
            destructive: true as const,
          },
        ]
      : []),
    ...(post.author?._id === myId
      ? [
          {
            label: "Edit",
            onClick: () =>
              nav(`/post/${post._id}/edit`, { state: { from: location } }),
          },
        ]
      : []),
    {
      label: "Go to post",
      onClick: () => nav(`/post/${post._id}`),
    },
    {
      label: "Copy link",
      onClick: async () => {
        try {
          await navigator.clipboard.writeText(
            `${SITE_ORIGIN}/post/${post._id}`
          );
        } catch {
          /* ignore */
        }
      },
    },
  ];

  return (
    <div className={css.shell}>
      <Sidebar />

      <main className={css.main}>
        <div className={css.card}>
          {/* левая колонка — картинка */}
          <div className={css.imageCol}>
            <img
              className={css.image}
              src={post.image || postFallback}
              alt={post.description || ""}
              onError={(e) => {
                e.currentTarget.src = postFallback;
              }}
            />
          </div>

          {/* правая колонка — инфо/комменты */}
          <div className={css.infoCol}>
            {/* шапка */}
            <header className={css.header}>
              <Link to={`/user/${post.author?._id}`} className={css.author}>
                <img
                  className={css.avatar}
                  src={post.author?.avatar || avatarFallback}
                  alt={post.author?.name || ""}
                  onError={(e) => {
                    e.currentTarget.src = avatarFallback;
                  }}
                />
                <div className={css.authorBox}>
                  <div className={css.authorName}>{post.author?.name}</div>
                  <div className={css.created}>{fmtDate(post.createdAt)}</div>
                </div>
              </Link>

              {post.author?._id === myId && (
                <button
                  className={css.moreBtn}
                  type="button"
                  onClick={() => setSheetOpen(true)}
                  aria-label="More"
                  title="More"
                >
                  <MoreHorizontal size={18} />
                </button>
              )}
            </header>

            {/* подпись */}
            {post.description && (
              <div className={css.caption}>
                <b>{post.author?.name}</b> {post.description}
              </div>
            )}

            {/* комментарии */}
            <ul className={css.comments}>
              {comments.map((c) => (
                <li key={c._id} className={css.commentRow}>
                  <Link to={`/user/${c.user?._id}`}>
                    <img
                      className={css.cmtAvatar}
                      src={c.user?.avatar || avatarFallback}
                      alt={c.user?.name || ""}
                      onError={(e) => {
                        e.currentTarget.src = avatarFallback;
                      }}
                    />
                  </Link>

                  <div className={css.cmtBody}>
                    <div className={css.cmtLine}>
                      <Link to={`/user/${c.user?._id}`} className={css.cmtUser}>
                        <b>{c.user?.name || "user"}</b>
                      </Link>
                      <span className={css.cmtText}>{c.text}</span>
                    </div>
                    <div className={css.cmtMeta}>{fmtDate(c.createdAt)}</div>
                  </div>

                  {c.user?._id === myId && (
                    <button
                      className={css.cmtDel}
                      title="Delete comment"
                      onClick={() => deleteComment(c._id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </li>
              ))}
            </ul>

            {/* действия */}
            <div className={css.actions}>
              <button
                className={`${css.likeBtn} ${iLikeThis ? css.liked : ""}`}
                onClick={toggleLike}
                disabled={busy}
                title={iLikeThis ? "Unlike" : "Like"}
                type="button"
              >
                <Heart size={22} />
              </button>
              <div className={css.likesCount}>{likes.count} likes</div>
            </div>

            {/* форма комментария */}
            <form className={css.addBox} onSubmit={sendComment}>
              <input
                className={css.input}
                placeholder="Add a comment…"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={2000}
              />
              <button
                className={css.sendBtn}
                type="submit"
                disabled={!commentText.trim() || busy}
              >
                Send
              </button>
            </form>
          </div>
        </div>

        <Footer />
      </main>

      {/* Action Sheet */}
      <ActionSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        items={sheetItems}
      />
    </div>
  );
}
