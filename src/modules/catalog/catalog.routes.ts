import { Router } from "express";
import { asyncHandler } from "../../http/asyncHandler";
import { getHomePromo } from "../home/home.service";
import { getCatalog } from "./catalog.service";

export const catalogRouter = Router();

catalogRouter.get(
  "/home",
  asyncHandler(async (_req, res) => {
    res.json(await getHomePromo());
  }),
);

catalogRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(await getCatalog());
  }),
);
