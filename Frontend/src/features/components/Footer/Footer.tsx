import { NavLink } from "react-router-dom";
import css from "./Footer.module.css";

export default function Footer() {
  return (
    <footer className={css.footer}>
      <nav className={css.links}>
        <NavLink to="/home">Home</NavLink>
        <NavLink to="/search">Search</NavLink>
        <NavLink to="/explore">Explore</NavLink>
        <NavLink to="/messages">Messages</NavLink>
        <NavLink to="/notifications">Notifications</NavLink>
        <NavLink to="/create">Create</NavLink>
        <NavLink to="/me">Profile</NavLink>
      </nav>
      <div className={css.copy}>© 2024 ICHgram</div>
    </footer>
  );
}
