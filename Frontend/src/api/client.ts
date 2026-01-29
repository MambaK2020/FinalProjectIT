import axios, { type InternalAxiosRequestConfig } from "axios";

/**
 * Базовый Axios-клиент
 * - baseURL берётся из VITE_API_BASE (или пустая строка → тот же origin)
 * - withCredentials включён (если на бэке нужны куки)
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || "",
  withCredentials: true,
});

/** Установка/сброс токена: в заголовок и localStorage */
export function setAuthToken(token: string | null): void {
  if (token && token.trim()) {
    localStorage.setItem("token", token);
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    localStorage.removeItem("token");
    delete api.defaults.headers.common.Authorization;
  }
}

/** На старте подтянем токен из localStorage */
const bootstrapToken = localStorage.getItem("token");
if (bootstrapToken) {
  setAuthToken(bootstrapToken);
}

/** Request-интерсептор: подхватываем токен, если он вдруг изменился */
api.interceptors.request.use((cfg: InternalAxiosRequestConfig) => {
  const token = localStorage.getItem("token");
  if (token && token.trim()) {
    cfg.headers = {
      ...(cfg.headers ?? {}),
      Authorization: `Bearer ${token}`,
    };
  }
  return cfg;
});
