import { useState, FormEvent } from "react";
import { Link } from "react-router-dom";
import { isAxiosError } from "axios";
import { api } from "@/api/client";
import css from "./Reset.module.css";

export default function Reset() {
  const [identifier, setIdentifier] = useState(""); // email или username
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      
      await api.post("/api/auth/reset-request", { identifier: identifier.trim() });
      setSent(true);
    } catch (err) {
      if (isAxiosError(err)) {
        // UX-дружелюбный ответ: даже если аккаунта нет, не раскрываем это.
        // Но отображаем общее сообщение, что письмо отправлено (как многие сервисы).
        if (err.response?.status === 404) {
          setSent(true);
        } else {
          setError(err.response?.data?.message ?? err.message);
        }
      } else {
        setError(err instanceof Error ? err.message : "Failed to send reset link");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={css.wrapper}>
      <div className={css.card}>
        <div className={css.iconWrap}>
          {/* простой lock-икон SVG */}
          <svg viewBox="0 0 24 24" className={css.icon} aria-hidden="true">
            <path d="M12 1a5 5 0 00-5 5v3H6a2 2 0 00-2 2v8a2 2 0 002 2h12a2 2 0 002-2v-8a2 2 0 00-2-2h-1V6a5 5 0 00-5-5zm-3 8V6a3 3 0 116 0v3H9z" />
          </svg>
        </div>

        <h2 className={css.title}>Trouble logging in?</h2>
        <p className={css.subtitle}>
          Enter your email, phone, or username and we'll send you a link to get back into your account.
        </p>

        {sent ? (
          <div className={css.success} role="status">
            If an account exists for <b>{identifier}</b>, we’ve sent a password reset link.
          </div>
        ) : (
          <>
            {error && (
              <div className={css.error} role="alert">
                {error}
              </div>
            )}

            <form className={css.form} onSubmit={onSubmit} noValidate>
              <input
                className={css.input}
                placeholder="Email or Username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                required
                disabled={loading}
              />
              <button className={css.button} type="submit" disabled={loading || !identifier.trim()}>
                {loading ? "Sending..." : "Reset your password"}
              </button>
            </form>

            <div className={css.or}>
              <span className={css.line} />
              <span className={css.orText}>OR</span>
              <span className={css.line} />
            </div>

            <div className={css.create}>
              <Link to="/register" className={css.link}>
                Create new account
              </Link>
            </div>
          </>
        )}

        <div className={css.back}>
          <Link to="/login" className={css.backBtn}>
            Back to login
          </Link>
        </div>
      </div>
    </div>
  );
}
