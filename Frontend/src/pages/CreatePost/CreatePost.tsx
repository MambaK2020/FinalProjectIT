// src/pages/CreatePost/CreatePost.tsx
import {
  useState,
  useMemo,
  useRef,
  useEffect,
  ChangeEvent,
  FormEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import Footer from "@/features/components/Footer/Footer";
import css from "./CreatePost.module.css";

export default function CreatePost() {
  const nav = useNavigate();

  const [file, setFile] = useState<File | null>(null);
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // превью
  const previewUrl = useMemo(() => (file ? URL.createObjectURL(file) : ""), [file]);

  // освобождаем предыдущий objectURL, чтобы не было утечек
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function onPickFile(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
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
    setError(null);

    if (!file) {
      setError("Please choose an image");
      return;
    }

    try {
      setSubmitting(true);

      const form = new FormData();
      form.append("imageFile", file);                 // <-- имя поля, которое ждёт бек
      if (description.trim()) form.append("description", description.trim());

      // Не указываем Content-Type вручную! Axios проставит boundary сам.
      await api.post("/api/posts", form);

      nav("/me");
    } catch (err) {
      const msg = isAxiosError(err)
        ? err.response?.data?.message ?? err.message
        : "Failed to create post";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className={css.page}>
      <aside className={css.aside}>
        <Sidebar />
      </aside>

      <main className={css.main}>
        <h1 className={css.title}>Create new post</h1>

        <form className={css.form} onSubmit={onSubmit} noValidate>
          <div className={css.uploader}>
            {previewUrl ? (
              <img className={css.preview} src={previewUrl} alt="preview" />
            ) : (
              <div
                className={css.dropArea}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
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
            <button className={css.btn} type="submit" disabled={submitting || !file}>
              {submitting ? "Publishing…" : "Publish"}
            </button>
          </div>
        </form>

        <Footer />
      </main>
    </div>
  );
}
