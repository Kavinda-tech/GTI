import { Router } from "express";
import asyncHandler from "express-async-handler";
import { listBuildParts } from "../utils/buildParts.js";

const router = Router();

// Public catalog used by the Build My PC page. Options are live products
// tagged with a buildCategory by an admin, so prices always match the
// authoritative product prices used at checkout.
router.get("/build-parts", asyncHandler(async (_req, res) => {
  res.set("Cache-Control", "no-cache");
  res.json({ categories: await listBuildParts() });
}));

export default router;
