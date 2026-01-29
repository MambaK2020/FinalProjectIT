import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import Footer from "@/features/components/Footer/Footer";
import css from "./UserProfile.module.css";
import { useAuth } from "@/features/auth/store";
import { useFollows } from "@/features/follows/store";

import type { PostItem, ProfileDTO } from "@/types/dto";
import { getPostId } from "@/types/dto";

// локальные fallback-изображения
import avatarFallback from "@/assets/images/avatar-fallback.png";
import postFallback from "@/assets/images/post-fallback.png";

// Эндпоинты фолловов 
const FOLLOW_BASE = "/api/follows";
const FOLLOW_STATE = (id: string) => `${FOLLOW_BASE}/${id}/state`;

type FollowStateDTO = {
  following: boolean;
  followers: number;
  followingCount: number;
};

// Типовое расширение для профиля с website 
type ProfileWithWebsite = ProfileDTO & { website?: string };

// Type guard: безопасно проверяем, есть ли поле website 
function hasWebsite(u: ProfileDTO): u is ProfileWithWebsite {
  return "website" in u;
}

export default function UserProfile() {
  const { id: userIdParam } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const me = useAuth((s) => s.user);
  const myId = me?.id ?? "";

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<ProfileDTO | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const [followState, setFollowState] = useState<FollowStateDTO>({
    following: false,
    followers: 0,
    followingCount: 0,
  });
  const [busy, setBusy] = useState(false);

  const incMyFollowing = useFollows((s) => s.incMyFollowing);
  const isMyself = !!user && user.id === myId;

  useEffect(() => {
    const userId = userIdParam ?? "";
    if (!userId) return;

    (async () => {
      try {
        setLoading(true);
        setError(null);

        const [u, p] = await Promise.all([
          api.get<{ user: ProfileDTO }>(`/api/users/${userId}`),
          api.get<{ items: PostItem[] }>(`/api/posts/user/${userId}`),
        ]);

        setUser(u.data.user);
        setPosts((p.data.items ?? []).filter((x) => getPostId(x) !== null));

        try {
          const { data } = await api.get<FollowStateDTO>(FOLLOW_STATE(userId));
          setFollowState({
            following: !!data.following,
            followers: Math.max(0, data.followers ?? 0),
            followingCount: Math.max(0, data.followingCount ?? 0),
          });
        } catch {
          // ok
        }
      } catch (e) {
        const msg = isAxiosError(e)
          ? typeof e.response?.data?.message === "string"
            ? e.response.data.message
            : e.message
          : "Failed to load profile";
        setError(msg);
      } finally {
        setLoading(false);
      }
    })();
  }, [userIdParam]);

  async function toggleFollow() {
    if (!user || busy || isMyself) return;
    setBusy(true);

    const wasFollowing = followState.following;

    setFollowState((prev) => ({
      ...prev,
      following: !prev.following,
      followers: prev.following ? Math.max(0, prev.followers - 1) : prev.followers + 1,
    }));
    incMyFollowing(wasFollowing ? -1 : +1);

    try {
      if (wasFollowing) {
        await api.delete(`${FOLLOW_BASE}/${user.id}`);
      } else {
        await api.post(`${FOLLOW_BASE}/${user.id}`);
      }
    } catch {
      // откат
      setFollowState((prev) => ({
        ...prev,
        following: wasFollowing,
        followers: wasFollowing ? prev.followers + 1 : Math.max(0, prev.followers - 1),
      }));
      incMyFollowing(wasFollowing ? +1 : -1);
    } finally {
      setBusy(false);
    }
  }

  function openMessage() {
    if (!user || isMyself) return;
    navigate(`/messages?to=${user.id}`);
  }

  if (loading) return <div className={css.center}>Loading…</div>;
  if (error) return <div className={css.center} style={{ color: "crimson" }}>{error}</div>;
  if (!user) return <div className={css.center}>User not found</div>;

  const postsCount = posts.length;
  const followers = followState.followers;
  const following = followState.followingCount;

  return (
    <div className={css.shell}>
      <Sidebar />

      <main className={css.main}>
        <div className={css.container}>
          <div className={css.header}>
            <img
              className={css.avatar}
              src={user.avatar || avatarFallback}
              alt={user.name}
              onError={(e) => {
                e.currentTarget.src = avatarFallback;
              }}
            />

            <div className={css.headerRight}>
              <div className={css.topRow}>
                <h2 className={css.username}>{user.name}</h2>

                <div className={css.actions}>
                  {isMyself ? (
                    <button
                      className={css.editBtn}
                      type="button"
                      onClick={() => navigate("/edit-profile")}
                    >
                      Edit profile
                    </button>
                  ) : (
                    <>
                      <button
                        className={`${css.followBtn} ${followState.following ? css.isFollowing : ""}`}
                        onClick={toggleFollow}
                        disabled={busy}
                        type="button"
                      >
                        {followState.following ? "Following" : "Follow"}
                      </button>
                      <button className={css.msgBtn} onClick={openMessage} disabled={busy} type="button">
                        Message
                      </button>
                    </>
                  )}
                </div>
              </div>

              <ul className={css.stats}>
                <li><b>{postsCount}</b> posts</li>
                <li><b>{followers}</b> followers</li>
                <li><b>{following}</b> following</li>
              </ul>

              <div className={css.bio}>
                {user.fullName && <strong>{user.fullName}</strong>}
                {user.bio && <p>{user.bio}</p>}
                {/* website — типобезопасно через type guard */}
                {hasWebsite(user) && user.website && (
                  <p className={css.website}>
                    <a href={user.website} target="_blank" rel="noreferrer">
                      {user.website}
                    </a>
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* GRID с постами */}
          <div className={css.grid}>
            {posts.map((p) => {
              const pid = getPostId(p);
              if (!pid) return null;
              return (
                <Link
                  key={pid}
                  to={`/post/${pid}`}
                  className={css.tile}
                  title={p.description || ""}
                  style={{ backgroundImage: `url(${p.image || postFallback})` }}
                  aria-label={p.description || "Open post"}
                  state={{ backgroundLocation: location }}
                />
              );
            })}
            {posts.length === 0 && <div className={css.empty}>No posts yet</div>}
          </div>
        </div>

        <Footer />
      </main>
    </div>
  );
}
