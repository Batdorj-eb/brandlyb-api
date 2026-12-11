import { Router } from "express";
import { asyncHandler } from "../../http/asyncHandler";
import { requireAuth, requireRole } from "../../middleware/auth";
import { readProduct, readStoreUpdate } from "../auth/input";
import { createProduct, storeForUser, updateStore } from "../catalog/catalog.service";

export const storeRouter = Router();

storeRouter.use(requireAuth, requireRole("store_admin"));

storeRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const store = await storeForUser(req.auth!.id);
    res.json({ store });
  }),
);

storeRouter.patch(
  "/",
  asyncHandler(async (req, res) => {
    const input = readStoreUpdate(req.body);
    const store = await updateStore(req.auth!.id, input);
    res.json({ store });
  }),
);

storeRouter.post(
  "/products",
  asyncHandler(async (req, res) => {
    const input = readProduct(req.body);
    const product = await createProduct(req.auth!.id, input);
    res.status(201).json({ product });
  }),
);
