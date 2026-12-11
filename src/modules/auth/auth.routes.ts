import { Router } from "express";
import { asyncHandler } from "../../http/asyncHandler";
import { requireAuth } from "../../middleware/auth";
import { readLogin, readRegister } from "./input";
import { login, logout, registerStore, sessionOf } from "./auth.service";

export const authRouter = Router();

authRouter.post(
  "/register",
  asyncHandler(async (req, res) => {
    const input = readRegister(req.body);
    const session = await registerStore(input);
    res.status(201).json(session);
  }),
);

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const input = readLogin(req.body);
    res.json(await login(input.email, input.password));
  }),
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await sessionOf(req.auth!));
  }),
);

authRouter.post(
  "/logout",
  requireAuth,
  asyncHandler(async (req, res) => {
    await logout(req.auth!);
    res.status(204).send();
  }),
);
