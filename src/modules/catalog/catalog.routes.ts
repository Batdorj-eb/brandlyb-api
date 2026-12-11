import { Router } from "express";
import { asyncHandler } from "../../http/asyncHandler";
import { getCatalog } from "./catalog.service";

export const catalogRouter = Router();

catalogRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(await getCatalog());
  }),
);
