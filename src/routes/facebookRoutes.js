import { Router } from "express";
import { getFacebookPosts } from "../controllers/facebookController.js";

const router = Router();

router.get("/posts", getFacebookPosts);

export default router;
