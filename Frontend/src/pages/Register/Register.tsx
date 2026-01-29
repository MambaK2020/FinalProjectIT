import { useState, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { useAuth } from "@/features/auth/store";
import css from "./Register.module.css";
import logoImg from "@/assets/images/logo.svg";

type Field = "email" | "name" | "fullName" | "password";
type FieldErrors = Partial<Record<Field, string>>;

export default function Register() {
  const nav = useNavigate();
  const { register: registerUser } = useAuth();

  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null); // верхний алерт
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});  // ошибки под полями

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setLoading(true);

    try {
      await registerUser(
        name.trim(),
        email.trim().toLowerCase(),
        password,
        fullName.trim()
      );
      nav("/me");
    } catch (err) {
      // Маппим backend-ошибки на поля
      if (isAxiosError(err)) {
        const status = err.response?.status;
        const data = err.response?.data as {
          message?: string;
          code?: string;
          details?: { keys?: string[] };
        } | undefined;

        // Дубликаты (Mongo 11000 -> наш 409 CONFLICT)
        if (status === 409 || data?.code === "CONFLICT") {
          const keys = data?.details?.keys ?? [];
          const fe: FieldErrors = {};
          if (keys.includes("name"))  fe.name  = "This username is already taken.";
          if (keys.includes("email")) fe.email = "This email is already in use.";
          if (Object.keys(fe).length > 0) {
            setFieldErrors(fe);
            setLoading(false);
            return;
          }
        }
        setFormError(data?.message ?? err.message);
      } else {
        setFormError(err instanceof Error ? err.message : "Sign up failed");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={css.wrapper}>
      <div className={css.card}>
        <div className={css.logo}>
          <img className={css.logoImg} src={logoImg} alt="ICIGRAM logo" />
        </div>

        <div className={css.subtitle}>
          Sign up to see photos and videos from your friends.
        </div>

        {formError && (
          <div className={css.error} role="alert" aria-live="polite">
            {formError}
          </div>
        )}

        <form className={css.form} onSubmit={onSubmit} noValidate>
          {/* Email */}
          <div className={css.field}>
            <input
              className={`${css.input} ${fieldErrors.email ? css.inputError : ""}`}
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              disabled={loading}
              aria-invalid={!!fieldErrors.email}
              aria-describedby={fieldErrors.email ? "err-email" : undefined}
            />
            {fieldErrors.email && (
              <div id="err-email" className={css.fieldError}>
                {fieldErrors.email}
              </div>
            )}
          </div>

          {/* Full Name */}
          <div className={css.field}>
            <input
              className={css.input}
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              autoComplete="name"
              required
              disabled={loading}
            />
          </div>

          {/* Username */}
          <div className={css.field}>
            <input
              className={`${css.input} ${fieldErrors.name ? css.inputError : ""}`}
              placeholder="Username"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (fieldErrors.name) {
                  setFieldErrors((p) => ({ ...p, name: undefined }));
                }
              }}
              autoComplete="username"
              required
              disabled={loading}
              aria-invalid={!!fieldErrors.name}
              aria-describedby={fieldErrors.name ? "err-username" : undefined}
            />
            {fieldErrors.name && (
              <div id="err-username" className={css.fieldError}>
                {fieldErrors.name}
              </div>
            )}
          </div>

          {/* Password */}
          <div className={css.field}>
            <input
              className={css.input}
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              disabled={loading}
            />
          </div>

          <button className={css.button} disabled={loading} type="submit">
            {loading ? "Signing up..." : "Sign up"}
          </button>
        </form>

        <div className={css.note}>
          Have an account?{" "}
          <Link className={css.link} to="/login">
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}
