// src/routes/searchRoutes.ts
import { Router } from "express";
import { searchUsers, explore } from "@/controllers/searchController.js";

const router = Router();

// /api/search/users?q=... 
router.get("/users", searchUsers);

//api/search/explore?limit=...  (алиас к постам) 
router.get("/explore", explore);

export default router;
