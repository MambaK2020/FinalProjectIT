export type PostBase = {
  image: string;
  description?: string;
  createdAt?: string;
};

export type PostWithUnderscoreId = PostBase & { _id: string };
export type PostWithId            = PostBase & { id: string };
export type PostItem              = PostWithUnderscoreId | PostWithId;

// Унифицированный доступ к id
export function getPostId(p: PostItem): string {
  return "_id" in p ? p._id : p.id;
}

// (необязательно, но удобно иметь под рукой)
export type AuthorDTO = { _id: string; name: string; avatar?: string };
export type ProfileDTO = {
  id: string;
  name: string;
  email: string;
  fullName?: string;
  avatar?: string;
  bio?: string;
};
