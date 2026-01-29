// src/features/components/Protected.tsx
import { ReactNode, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "@/features/auth/store";

export default function Protected({ children }: { children: ReactNode }) {
  const { token, user, restore } = useAuth();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (token && !user) {
        await restore();
      }
      if (mounted) setReady(true);
    })();
    return () => { mounted = false; };
  }, [token, user, restore]);

  if (!token) return <Navigate to="/login" replace />;
  if (!ready) return null; // можно показать спиннер
  return <>{children}</>;
}


