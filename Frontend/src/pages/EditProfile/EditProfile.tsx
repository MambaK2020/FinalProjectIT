import { useEffect, useRef, useState, FormEvent, ChangeEvent } from "react";
import { useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "../../features/components/Sidebar/Sidebar";
import css from "./EditProfile.module.css";
import { useAuth } from "@/features/auth/store";
import { avatarFallback } from "@/constants/fallback";

type UserDTO = {
  id: string;
  name: string;
  email: string;
  fullName?: string;
  avatar?: string;
  bio?: string;
  website?: string; // можно оставить опциональным — бэкенд не сломает
};

type MeWrapped = { user: UserDTO };

function normalizeUser(v: unknown): UserDTO {
  if (typeof v === "object" && v !== null) {
    if ("user" in v) return (v as MeWrapped).user;
    return v as UserDTO;
  }
  throw new Error("Bad server response");
}

type UpdateBody = {
  name?: string;
  bio?: string;
  avatar?: string; // data:URL (base64) или обычный URL
  // website?: string;
};

export default function EditProfile() {
  const nav = useNavigate();
  const updateUser = useAuth((s) => s.updateUser);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [website, setWebsite] = useState(""); // UI-поле (пока не сохраняем)
  const [bio, setBio] = useState("");
  const [avatar, setAvatar] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setLoading(true);
        const { data } = await api.get<unknown>("/api/auth/me");
        const me = normalizeUser(data);

        setName(me.name ?? "");
        setBio(me.bio ?? "");
        setAvatar(me.avatar ?? "");
        setWebsite(me.website ?? "");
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
  }, []);

  async function fileToDataUrl(file: File): Promise<string> {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const mime = file.type || "image/jpeg";
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const base64 = btoa(binary);
    return `data:${mime};base64,${base64}`;
  }

  async function onPickFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError("Please choose an image file");
      return;
    }
    setError(null);
    setAvatar(await fileToDataUrl(f));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setOk(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Username is required");
      return;
    }

    try {
      setSaving(true);

      const payload: UpdateBody = { name: trimmed, bio };
      if (avatar) payload.avatar = avatar;
      // if (website) payload.website = website;

      const { data } = await api.patch<unknown>("/api/users/me", payload);
      const updated = normalizeUser(data);

      setName(updated.name ?? "");
      setBio(updated.bio ?? "");
      setAvatar(updated.avatar ?? "");
      updateUser(updated);

      setOk("Profile saved");
      setTimeout(() => nav("/me"), 400);
    } catch (e) {
      const msg = isAxiosError(e)
        ? typeof e.response?.data?.message === "string"
          ? e.response.data.message
          : e.message
        : "Failed to save profile";
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className={css.center}>Loading…</div>;
  if (error)
    return (
      <div className={css.center} style={{ color: "crimson" }}>
        {error}
      </div>
    );

  return (
    <div className={css.page}>
      <aside className={css.aside}>
        <Sidebar />
      </aside>

      <main className={css.main}>
        <h1 className={css.title}>Edit profile</h1>

        <form className={css.form} onSubmit={onSubmit} noValidate>
          {/* карточка профиля */}
          <div className={css.profileCard}>
            <img
              className={css.avatar}
              src={avatar || avatarFallback}
              alt="avatar"
              onError={(e) => {
                e.currentTarget.src = avatarFallback;
              }}
            />
            <div className={css.profileText}>
              <div className={css.profileName}>{name || "Username"}</div>
              <div className={css.profileSub}>Change your profile photo</div>
            </div>
            <button
              className={css.newPhotoBtn}
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={saving}
            >
              New photo
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={onPickFile}
              hidden
            />
          </div>

          {/* поля */}
          <div className={css.field}>
            <label className={css.label}>Username</label>
            <input
              className={css.input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="username"
              autoComplete="username"
              required
              disabled={saving}
            />
          </div>

          <div className={css.field}>
            <label className={css.label}>Website</label>
            <div className={css.inputWrap}>
              <span className={css.iconLeft} aria-hidden>
                🔗
              </span>
              <input
                className={`${css.input} ${css.inputWithIcon}`}
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="your.link / bit.ly / site.com"
                inputMode="url"
                disabled={saving}
              />
            </div>
          </div>

          <div className={css.field}>
            <label className={css.label}>
              About <span className={css.counter}>{bio.length}/150</span>
            </label>
            <div className={css.textareaWrap}>
              <textarea
                className={css.textarea}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={150}
                placeholder="Tell something about yourself"
                disabled={saving}
              />
              <span className={css.counterFloat}>{bio.length}/150</span>
            </div>
          </div>

          {ok && <div className={css.ok}>{ok}</div>}
          {error && <div className={css.err}>{error}</div>}

          <div className={css.actions}>
            <button className={css.saveBtn} type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
