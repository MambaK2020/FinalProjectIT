import { api } from "@/api/client";
import type { AuthResponse, UserDTO } from "@/types/dto";

export async function loginApi(email: string, password: string) {
  const { data } = await api.post<AuthResponse>("/api/auth/login", { email, password });
  return data;
}

export async function registerApi(
  name: string,
  email: string,
  password: string,
  fullName?: string,
  avatar?: string
) {
  const payload = { name, email, password, fullName, avatar };
  const { data } = await api.post<AuthResponse>("/api/auth/register", payload);
  return data;
}

export async function meApi() {
  const { data } = await api.get<{ user: UserDTO }>("/api/auth/me");
  return data.user;
}
