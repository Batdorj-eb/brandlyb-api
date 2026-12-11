import path from "node:path";
import cors from "cors";
import express from "express";
import { config } from "./config";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";
import { adminRouter } from "./modules/admin/admin.routes";
import { authRouter } from "./modules/auth/auth.routes";
import { catalogRouter } from "./modules/catalog/catalog.routes";
import { storeRouter } from "./modules/store/store.routes";
import { uploadsRouter } from "./modules/uploads/uploads.routes";

export const app = express();

app.use(cors({ origin: config.frontendOrigin, credentials: true }));
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

app.use("/api/uploads", uploadsRouter);
app.use("/api/auth", authRouter);
app.use("/api/catalog", catalogRouter);
app.use("/api/admin", adminRouter);
app.use("/api/store", storeRouter);

app.use(notFoundHandler);
app.use(errorHandler);
