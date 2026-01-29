import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import Footer from "@/features/components/Footer/Footer";
import css from "./Me.module.css";
import { avatarFallback, postFallback } from "@/constants/fallback";
import { useFollows } from "@/features/follows/store";

import type { PostItem, ProfileDTO } from "@/types/dto";
import { getPostId } from "@/types/dto";

type ListWithTotal<T> = { items: T[]; total: number };

function getErrorMessage(err: unknown): string {
  if (isAxiosError(err)) {
    const m = err.response?.data?.message;
    return typeof m === "string" ? m : err.message;
  }
  if (err instanceof Error) return err.message;
  return "Failed to load profile";
}

export default function Me() {
  const nav = useNavigate();
  const location = useLocation();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profile, setProfile] = useState<ProfileDTO | null>(null);
  const [posts, setPosts] = useState<PostItem[]>([]);

  const [followers, setFollowers] = useState(0);
  const [following, setFollowing] = useState(0);

  // синхронизируем глобальный счётчик following
  const setMyFollowingCount = useFollows((s) => s.setMyFollowingCount);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        setError(null);

        // 1) текущий пользователь
        const meResp = await api.get<{ user: ProfileDTO }>("/api/auth/me");
        const me = meResp.data.user;
        setProfile(me);

        if (!me?.id) {
          setPosts([]);
          setFollowers(0);
          setFollowing(0);
          setMyFollowingCount(0);
          return;
        }

        // 2) посты + тоталы подписчиков/подписок
        const [postsResp, followersResp, followingResp] = await Promise.all([
          api.get<{ items: PostItem[] }>(`/api/posts/user/${me.id}`),
          api.get<ListWithTotal<unknown>>(`/api/follows/${me.id}/followers?limit=1`),
          api.get<ListWithTotal<unknown>>(`/api/follows/${me.id}/following?limit=1`),
        ]);

        setPosts(postsResp.data.items ?? []);
        const fols = followersResp.data.total ?? 0;
        const fwing = followingResp.data.total ?? 0;

        setFollowers(fols);
        setFollowing(fwing);
        setMyFollowingCount(fwing); // обновим глобально
      } catch (e) {
        setError(getErrorMessage(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [setMyFollowingCount]);

  if (loading) return <div className={css.center}>Loading…</div>;
  if (error) {
    return (
      <div className={css.center} style={{ color: "crimson" }}>
        {error}
      </div>
    );
  }
  if (!profile) return <div className={css.center}>No profile</div>;

  const postsCount = posts.length;

  return (
    <div className={css.shell}>
      <Sidebar />

      <main className={css.main}>
        <div className={css.container}>
          {/* header */}
          <div className={css.header}>
            <img
              className={css.avatar}
              src={profile.avatar || avatarFallback}
              alt={`${profile.name} avatar`}
              loading="lazy"
              onError={(e) => {
                e.currentTarget.src = avatarFallback;
              }}
            />

            <div className={css.headerRight}>
              <div className={css.topRow}>
                <h2 className={css.username}>{profile.name}</h2>
                <button
                  className={css.editBtn}
                  type="button"
                  onClick={() => nav("/edit-profile")}
                >
                  Edit profile
                </button>
              </div>

              <ul className={css.stats}>
                <li>
                  <b>{postsCount}</b> posts
                </li>
                <li>
                  <b>{followers}</b> followers
                </li>
                <li>
                  <b>{following}</b> following
                </li>
              </ul>

              <div className={css.bio}>
                {profile.fullName && <strong>{profile.fullName}</strong>}
                {profile.bio && <p>{profile.bio}</p>}
              </div>
            </div>
          </div>

          {/* grid */}
          <div className={css.grid}>
            {posts.map((p) => {
              const id = getPostId(p);
              if (!id) return null; // защита от битых id

              return (
                <Link
                  key={id}
                  to={`/post/${id}`}
                  className={css.tile}
                  title={p.description || ""}
                  style={{ backgroundImage: `url(${p.image || postFallback})` }}
                  aria-label={p.description || "Open post"}
                  state={{ backgroundLocation: location }} // для модалки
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
