import {
  useEffect,
  useMemo,
  useRef,
  useState,
  ChangeEvent,
  FormEvent,
} from "react";
import { useNavigate, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import css from "../CreatePost/CreatePost.module.css"; // переиспользуем стили

type PostDTO = {
  _id: string;
  image: string;
  description?: string;
  createdAt?: string;
  author?: { _id: string; name: string };
};

export default function EditPost() {
  const { id = "" } = useParams<{ id: string }>();
  const nav = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // исходные данные поста
  const [originalImg, setOriginalImg] = useState<string>("");
  const [description, setDescription] = useState("");

  // выбранный новый файл (необязателен)
  const [file, setFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // превью: если выбран новый файл — его, иначе оригинал
  const previewUrl = useMemo(() => {
    if (file) return URL.createObjectURL(file);
    return originalImg;
  }, [file, originalImg]);

  // чистим objectURL при смене файла/размонтировании
  useEffect(() => {
    return () => {
      if (file) URL.revokeObjectURL(previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const { data } = await api.get<{ post: PostDTO }>(`/api/posts/${id}`);
        const p = data.post;
        setOriginalImg(p.image || "");
        setDescription(p.description || "");
      } catch (e) {
        const msg = isAxiosError(e)
          ? e.response?.data?.message || e.message
          : "Failed to load post";
        setError(msg);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  function onPickFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] || null;
    if (!f) return;
    if (!f.type.startsWith("image/")) {
      setError("Please choose an image file");
      return;
    }
    setError(null);
    setFile(f);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!id) return;

    try {
      setSaving(true);
      setError(null);

      // multipart/form-data
      const form = new FormData();
      if (file) form.append("imageFile", file); // имя поля — как в create
      form.append("description", description || ""); // можно и пустую строку

      await api.patch(`/api/posts/${id}`, form, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      nav(`/post/${id}`); // назад к посту
    } catch (e) {
      const msg = isAxiosError(e)
        ? e.response?.data?.message || e.message
        : "Failed to update post";
      setError(msg);
    } finally {
      setSaving(false);
    }
  }

  if (loading)
    return (
      <div className={css.page} style={{ padding: 24 }}>
        Loading…
      </div>
    );
  if (error)
    return (
      <div className={css.page} style={{ padding: 24, color: "crimson" }}>
        {error}
      </div>
    );

  return (
    <div className={css.page}>
      <aside className={css.aside}>
        <Sidebar />
      </aside>

      <main className={css.main}>
        <h1 className={css.title}>Edit post</h1>

        <form className={css.form} onSubmit={onSubmit}>
          <div className={css.uploader}>
            {previewUrl ? (
              <img className={css.preview} src={previewUrl} alt="preview" />
            ) : (
              <div
                className={css.dropArea}
                onClick={() => fileInputRef.current?.click()}
              >
                <p>Click to choose an image</p>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={onPickFile}
              hidden
            />
          </div>

          <label className={css.label}>Description</label>
          <textarea
            className={css.textarea}
            placeholder="Write a caption…"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={2000}
          />

          {error && <div className={css.error}>{error}</div>}

          <div className={css.actions}>
            <button className={css.btn} type="submit" disabled={saving}>
              {saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
