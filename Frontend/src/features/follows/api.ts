export const FOLLOW_API = {
    state:     (userId: string) => `/api/follows/${userId}/state`,
    followers: (userId: string) => `/api/follows/${userId}/followers`,
    following: (userId: string) => `/api/follows/${userId}/following`,
    toggle:    (userId: string) => `/api/follows/${userId}`,
  };
  