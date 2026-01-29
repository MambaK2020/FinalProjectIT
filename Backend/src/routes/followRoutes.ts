import { Router } from "express";
import { authGuard } from "@/middlewares/authMiddleware.js";
import {
  getMyFollowingCount,
  getFollowers,
  getFollowing,
  getFollowState,
  followUser,
  unfollowUser,
} from "@/controllers/followController.js";

const router = Router();

/**
 * Сколько пользователей читает ТЕКУЩИЙ пользователь
 * GET /api/follows/me/following-count -> { count: number }
 */
router.get("/me/following-count", authGuard, getMyFollowingCount);

/**
 * Список подписчиков пользователя
 * GET /api/follows/:userId/followers?limit=&page=
 * -> { items: UserShortDTO[], total, page, limit, hasMore }
 */
router.get("/:userId/followers", authGuard, getFollowers);

/**
 * Список тех, на кого пользователь подписан
 * GET /api/follows/:userId/following?limit=&page=
 * -> { items: UserShortDTO[], total, page, limit, hasMore }
 */
router.get("/:userId/following", authGuard, getFollowing);

/**
 * Состояние подписки относительно ЦЕЛЕВОГО пользователя
 * GET /api/follows/:id/state
 * -> { followers, following, followingCount }
 */
router.get("/:id/state", authGuard, getFollowState);

/**
 * Подписаться / Отписаться
 * POST /api/follows/:targetId  -> { following: true }
 * DELETE /api/follows/:targetId -> { following: false }
 */
router.post("/:targetId", authGuard, followUser);
router.delete("/:targetId", authGuard, unfollowUser);

export default router;
