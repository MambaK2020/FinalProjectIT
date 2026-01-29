import { NavLink, useNavigate } from "react-router-dom";
import type { LucideIcon } from "lucide-react";
import {
  Home,
  Search,
  Compass,
  MessageCircle,
  Bell,
  PlusSquare,
  User as UserIcon,
  LogOut,
} from "lucide-react";
import { useAuth } from "@/features/auth/store";
import css from "./Sidebar.module.css";

type Item = {
  to: string;
  label: string;
  Icon: LucideIcon;
  end?: boolean;
};

const items: Item[] = [
  { to: "/home", label: "Home", Icon: Home },
  { to: "/search", label: "Search", Icon: Search },
  { to: "/explore", label: "Explore", Icon: Compass },
  { to: "/messages", label: "Messages", Icon: MessageCircle },
  { to: "/notifications", label: "Notifications", Icon: Bell },
  { to: "/create", label: "Create", Icon: PlusSquare },
  { to: "/me", label: "Profile", Icon: UserIcon },
];

export default function Sidebar() {
  const { logout } = useAuth();
  const nav = useNavigate();

  const onLogout = () => {
    logout(); // очищает token и user в zustand + Authorization header
    nav("/login"); // переносим на страницу логина
  };

  return (
    <aside className={css.sidebar}>
      <div className={css.brand}>ICHGRAM</div>

      <nav className={css.nav}>
        {items.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              [css.link, isActive ? css.active : ""].join(" ")
            }
            aria-label={label}
          >
            <span className={css.icon} aria-hidden="true">
              <Icon size={22} />
            </span>
            <span className={css.text}>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className={css.spacer} />

      {/* Logout как кнопка внизу */}
      <button type="button" className={css.linkButton} onClick={onLogout}>
        <span className={css.icon} aria-hidden="true">
          <LogOut size={22} />
        </span>
        <span className={css.text}>Logout</span>
      </button>
    </aside>
  );
}
