
import { api } from "./client";
import type { AuthResponse, UserDTO } from "@/types/dto";

export async function loginApi(email: string, password: string) {
  const { data } = await api.post<AuthResponse>("/api/auth/login", { email, password });
  return data; // { token, user }
}

export async function meApi() {
  const { data } = await api.get<{ user: UserDTO }>("/api/auth/me");
  return data.user; // UserDTO
}
