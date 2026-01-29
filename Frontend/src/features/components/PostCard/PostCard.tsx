import { useMemo, useState, FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Heart, MessageCircle, Bookmark, Ellipsis } from "lucide-react";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import css from "./PostCard.module.css";
import { useAuth } from "@/features/auth/store";
import ActionSheet, {
  type ActionItem,
} from "@/features/components/ActionSheet/ActionSheet";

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

type Props = {
  post: PostFeedItem;
  /** Чтобы убрать карточку из ленты после удаления */
  onDeleted?: (id: string) => void;
};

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

export default function PostCard({ post, onDeleted }: Props) {
  const nav = useNavigate();
  const location = useLocation();
  const me = useAuth((s) => s.user);
  const myId = me?.id ?? "";

  const [likes, setLikes] = useState<number>(post.likesCount ?? 0);
  const [iLike, setILike] = useState<boolean>(false);
  const [sending, setSending] = useState(false);
  const [comment, setComment] = useState("");

  const [sheetOpen, setSheetOpen] = useState(false);
  const isMine = myId === post.author._id;

  // двуклик-лайк
  const onDoubleLike = async () => {
    if (iLike) return;
    await toggleLike();
  };

  async function toggleLike() {
    try {
      setILike((v) => !v);
      setLikes((n) => (iLike ? Math.max(0, n - 1) : n + 1));
      if (iLike) {
        await api.delete(`/api/likes/${post._id}`);
      } else {
        await api.post(`/api/likes/${post._id}`);
      }
    } catch {
      setILike((v) => !v);
      setLikes((n) => (iLike ? n + 1 : Math.max(0, n - 1)));
    }
  }

  async function sendComment(e: FormEvent) {
    e.preventDefault();
    if (!comment.trim() || sending) return;
    try {
      setSending(true);
      await api.post(`/api/comments/${post._id}`, { text: comment.trim() });
      setComment("");
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data?.message ?? err.message)
        : "Comment failed";
      console.warn(msg);
    } finally {
      setSending(false);
    }
  }

  async function deletePost() {
    try {
      // подтверждение перед удалением
      if (!confirm("Delete this post?")) return;
      await api.delete(`/api/posts/${post._id}`);
      onDeleted?.(post._id);
    } catch (err) {
      const msg = isAxiosError(err)
        ? (err.response?.data?.message ?? err.message)
        : "Delete failed";
      alert(msg);
    }
  }

  function goToPost() {
    nav(`/post/${post._id}`, { state: { backgroundLocation: location } });
  }

  async function copyLink() {
    try {
      const href = `${window.location.origin}/post/${post._id}`;
      await navigator.clipboard.writeText(href);
    } catch {
      /* ignore */
    }
  }

  function editPost() {
    nav(`/edit-post/${post._id}`);
  }

  const menuItems: ActionItem[] = isMine
    ? [
        { label: "Delete", onClick: deletePost, destructive: true },
        { label: "Edit", onClick: editPost },
        { label: "Go to post", onClick: goToPost },
        { label: "Copy link", onClick: copyLink },
      ]
    : [
        { label: "Go to post", onClick: goToPost },
        { label: "Copy link", onClick: copyLink },
      ];

  const captionUser = useMemo(() => post.author?.name ?? "user", [post.author]);

  return (
    <article className={css.card}>
      {/* header */}
      <header className={css.header}>
        <Link to={`/user/${post.author._id}`} className={css.author}>
          <img
            className={css.avatar}
            src={post.author.avatar || "/avatar-fallback.png"}
            alt={post.author.name}
          />
          <span className={css.username}>{post.author.name}</span>
        </Link>

        {/* три точки */}
        <button
          className={css.moreBtn}
          aria-label="More"
          onClick={() => setSheetOpen(true)}
        >
          <Ellipsis size={18} />
        </button>
      </header>

      {/* image */}
      <button
        className={css.imageBtn}
        onDoubleClick={onDoubleLike}
        onClick={goToPost}
        title={post.description || ""}
        style={{ backgroundImage: `url(${post.image})` }}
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
            onClick={goToPost}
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
          <button className={css.viewAll} onClick={goToPost}>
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

      {/* sheet */}
      <ActionSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        items={menuItems}
      />
    </article>
  );
}
