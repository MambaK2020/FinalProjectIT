// src/features/components/PostCard/PostCard.tsx
import { useMemo, useState, FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Heart, MessageCircle, Bookmark, Ellipsis } from "lucide-react";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import { avatarFallback, postFallback } from "@/constants/fallback";
import css from "./PostCard.module.css";

export type Author = {
  _id: string;
  name: string;
  avatar?: string;
};

export type PostFeedItem = {
  _id: string;
  image: string;
  description?: string;
  createdAt?: string;
  author: Author;
  likesCount?: number;
  commentsPreview?: Array<{
    _id: string;
    text: string;
    user: { _id: string; name?: string };
  }>;
};

type Props = { post: PostFeedItem };

function fmtDate(iso?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  const m = Math.floor(diff / 60000);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const days = Math.floor(h / 24);
  return `${days}d`;
}

export default function PostCard({ post }: Props) {
  const nav = useNavigate();
  const location = useLocation();

  const [likes, setLikes] = useState<number>(post.likesCount ?? 0);
  const [iLike, setILike] = useState<boolean>(false);
  const [sending, setSending] = useState(false);
  const [comment, setComment] = useState("");

  const captionUser = useMemo(() => post.author?.name ?? "user", [post.author]);

  // двойной клик — лайк
  const onDoubleLike = async () => {
    if (iLike) return;
    await toggleLike();
  };

  async function toggleLike() {
    // вычисляем новое значение лайка синхронно, чтобы не попасть в гонку с setState
    const nextLike = !iLike;
    // оптимистично обновляем UI
    setILike(nextLike);
    setLikes((n) => (nextLike ? n + 1 : Math.max(0, n - 1)));

    try {
      if (nextLike) {
        await api.post(`/api/likes/${post._id}`);
      } else {
        await api.delete(`/api/likes/${post._id}`);
      }
    } catch {
      // откат при ошибке
      setILike(!nextLike);
      setLikes((n) => (!nextLike ? n + 1 : Math.max(0, n - 1)));
    }
  }

  async function sendComment(e: FormEvent) {
    e.preventDefault();
    const text = comment.trim();
    if (!text || sending) return;

    try {
      setSending(true);
      await api.post(`/api/comments/${post._id}`, { text });
      setComment("");
      // при желании можно обновить превью комментов отдельным GET
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data?.message ?? err.message)
        : "Comment failed";
      console.warn(msg);
    } finally {
      setSending(false);
    }
  }

  const imageUrl = post.image || postFallback;

  return (
    <article className={css.card}>
      {/* header */}
      <header className={css.header}>
        <Link to={`/user/${post.author._id}`} className={css.author}>
          <img
            className={css.avatar}
            src={post.author.avatar || avatarFallback}
            alt={post.author.name}
            onError={(e) => {
              e.currentTarget.src = avatarFallback;
            }}
          />
          <span className={css.username}>{post.author.name}</span>
        </Link>
        <button className={css.moreBtn} aria-label="More">
          <Ellipsis size={18} />
        </button>
      </header>

      {/* image — фон + фоллбэк */}
      <button
        className={css.imageBtn}
        onDoubleClick={onDoubleLike}
        onClick={() =>
          nav(`/post/${post._id}`, { state: { backgroundLocation: location } })
        }
        title={post.description || ""}
        style={{ backgroundImage: `url(${imageUrl})` }}
        type="button"
        aria-label="Open post"
      />

      {/* actions */}
      <div className={css.actions}>
        <div className={css.left}>
          <button
            className={`${css.iconBtn} ${iLike ? css.liked : ""}`}
            onClick={toggleLike}
            aria-label={iLike ? "Unlike" : "Like"}
            title={iLike ? "Unlike" : "Like"}
          >
            <Heart size={24} />
          </button>
          <button
            className={css.iconBtn}
            aria-label="Comment"
            title="Comment"
            onClick={() =>
              nav(`/post/${post._id}`, {
                state: { backgroundLocation: location },
              })
            }
          >
            <MessageCircle size={24} />
          </button>
        </div>
        <button className={css.iconBtn} aria-label="Save" title="Save">
          <Bookmark size={24} />
        </button>
      </div>

      {/* meta */}
      <div className={css.likes}>{likes} likes</div>

      {/* caption */}
      {post.description && (
        <div className={css.caption}>
          <Link to={`/user/${post.author._id}`} className={css.bold}>
            {captionUser}
          </Link>{" "}
          <span className={css.text}>{post.description}</span>
        </div>
      )}

      {/* preview comments */}
      {!!post.commentsPreview?.length && (
        <div className={css.preview}>
          {post.commentsPreview.slice(0, 2).map((c) => (
            <div key={c._id} className={css.previewLine}>
              <Link to={`/user/${c.user._id}`} className={css.bold}>
                {c.user.name || "user"}
              </Link>{" "}
              <span>{c.text}</span>
            </div>
          ))}
          <button
            className={css.viewAll}
            onClick={() =>
              nav(`/post/${post._id}`, {
                state: { backgroundLocation: location },
              })
            }
          >
            View all comments
          </button>
        </div>
      )}

      <div className={css.time}>{fmtDate(post.createdAt)}</div>

      {/* add comment */}
      <form className={css.addRow} onSubmit={sendComment}>
        <input
          className={css.input}
          placeholder="Add a comment…"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={2000}
        />
        <button
          className={css.postBtn}
          type="submit"
          disabled={!comment.trim() || sending}
        >
          Post
        </button>
      </form>
    </article>
  );
}
