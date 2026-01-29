import { Link, useNavigate } from "react-router-dom";
import Sidebar from "@/features/components/Sidebar/Sidebar";
import Footer from "@/features/components/Footer/Footer";
import css from "./NotFound.module.css";

// можешь заменить на любую картинку телефона, у тебя уже есть Background.png
import phoneImg from "@/assets/images/Background.png";

export default function NotFound() {
  const nav = useNavigate();

  return (
    <div className={css.shell}>
      <Sidebar />

      <main className={css.main}>
        <section className={css.card}>
          <img className={css.phone} src={phoneImg} alt="" />

          <div className={css.content}>
            <h1 className={css.title}>Oops! Page Not Found (404 Error)</h1>
            <p className={css.subtitle}>
              We’re sorry, but the page you’re looking for doesn’t seem to exist.
              If you typed the URL manually, please double-check the spelling.
              If you clicked on a link, it may be outdated or broken.
            </p>

            <div className={css.actions}>
              <button className={css.btnSecondary} onClick={() => nav(-1)}>
                Back
              </button>
              <Link to="/home" className={css.btnPrimary}>
                Go to Home
              </Link>
            </div>
          </div>
        </section>

        <Footer />
      </main>
    </div>
  );
}
