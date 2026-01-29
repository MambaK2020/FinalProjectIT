import { useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import Protected from "@/features/components/Protected";
import { useAuth } from "@/features/auth/store";
import { connectSocket, disconnectSocket } from "@/features/socket/client";

import Login from "@/pages/Login/Login";
import Register from "@/pages/Register/Register";
import Main from "@/pages/Main/Main";
import Me from "@/pages/Me/Me";
import EditProfile from "@/pages/EditProfile/EditProfile";
import UserProfile from "@/pages/UserProfile/UserProfile";
import CreatePost from "@/pages/CreatePost/CreatePost";
import PostDetail from "@/pages/PostDetail/PostDetail";
import EditPost from "@/pages/EditPost/EditPost";
import Search from "@/pages/Search/Search";
import Explore from "@/pages/Explore/Explore";
import Messages from "@/pages/Messages/Messages";
import Notifications from "@/pages/Notifications/Notifications";
import NotFound from "@/pages/NotFound/NotFound";
import Reset from "@/pages/Reset/Reset";

// Если авторизован — отправляем на /home, иначе — на /login
function RootGate() {
  const { token } = useAuth();
  return <Navigate to={token ? "/home" : "/login"} replace />;
}

export default function App() {
  const { token, user } = useAuth();

  // Подключение socket.io после логина и отписка при выходе
  useEffect(() => {
    if (token && user?.id) {
      connectSocket(token, user.id);
      return () => disconnectSocket();
    }
  }, [token, user?.id]);

  return (
    <Routes>
      {/* публичные */}
      <Route path="/" element={<RootGate />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* защищённые */}
      <Route
        path="/home"
        element={
          <Protected>
            <Main />
          </Protected>
        }
      />
      <Route
        path="/me"
        element={
          <Protected>
            <Me />
          </Protected>
        }
      />
      <Route
        path="/edit-profile"
        element={
          <Protected>
            <EditProfile />
          </Protected>
        }
      />
      <Route
        path="/create"
        element={
          <Protected>
            <CreatePost />
          </Protected>
        }
      />
      <Route
        path="/user/:id"
        element={
          <Protected>
            <UserProfile />
          </Protected>
        }
      />
      <Route
        path="/post/:id"
        element={
          <Protected>
            <PostDetail />
          </Protected>
        }
      />
      <Route
        path="/post/:id/edit"
        element={
          <Protected>
            <EditPost />
          </Protected>
        }
      />
      <Route
        path="/search"
        element={
          <Protected>
            <Search />
          </Protected>
        }
      />
      <Route
        path="/explore"
        element={
          <Protected>
            <Explore />
          </Protected>
        }
      />
      <Route
        path="/messages"
        element={
          <Protected>
            <Messages />
          </Protected>
        }
      />
      <Route
        path="/notifications"
        element={
          <Protected>
            <Notifications />
          </Protected>
        }
      />
      <Route path="/reset" element={<Reset />} />
      {/* 404 */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
