// Унифицированный пользователь, который фронт ждёт из бэка
export type UserDTO = {
  id: string;
  name: string;
  email: string;
  fullName?: string;
  avatar?: string;
  bio?: string;
  website?: string;   // если поле уже есть/планируется на бэке
  createdAt?: string;
  updatedAt?: string;
};

// Если у тебя уже есть ProfileDTO и он совпадает по структуре — можно так:
// export type ProfileDTO = UserDTO;

// Ответ логина
export type AuthResponse = {
  token: string;
  user: UserDTO;
};

/* --- Остальные твои типы, которые уже были --- */
// например:
export type PostItem = {
  _id?: string;   // сервер может прислать _id
  id?: string;    // а может id
  image: string;
  description?: string;
  createdAt?: string;
  // ...
};

// helper: получить id поста независимо от _id/id
export function getPostId(p: { _id?: string; id?: string } | null | undefined): string | null {
  if (!p) return null;
  return (p._id ?? p.id) ?? null;
}
