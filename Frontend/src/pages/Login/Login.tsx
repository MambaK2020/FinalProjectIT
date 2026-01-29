import { useState, FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/features/auth/store"
import css from "./Login.module.css";
import phoneImg from "@/assets/images/Background.png";
import logoImg from "@/assets/images/logo.svg";


export default function Login() {
  const nav = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
      nav("/me");
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Login failed. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };
  console.log("assets:", { phoneImg, logoImg });

  return (
    <main className={css.wrapper}>
      <div className={css.layout}>
        <img className={css.phone} src={phoneImg} alt="" />
        <div className={css.card}>
          <div className={css.logo}>
            <img className={css.logoImg} src={logoImg} alt="Mini IG" />
          </div>

          {error && (
            <div className={css.error} role="alert" aria-live="polite">
              {error}
            </div>
          )}

          <form className={css.form} onSubmit={onSubmit} noValidate>
            <input
              className={css.input}
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
              disabled={loading}
            />
            <input
              className={css.input}
              type="password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
              disabled={loading}
            />
            <button className={css.button} disabled={loading} type="submit">
              {loading ? "Logging in..." : "Log in"}
            </button>

            <div className={css.split}>OR</div>

            <div className={css.links}>
              <Link className={css.link} to="/reset">
                Forgot password?
              </Link>
            </div>
          </form>

          <div className={css.note}>
            Don’t have an account?{" "}
            <Link className={css.link} to="/register">
              Sign up
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
