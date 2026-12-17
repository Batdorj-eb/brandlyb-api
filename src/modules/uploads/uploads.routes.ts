import { mkdirSync } from "node:fs";
import path from "node:path";
import { Router } from "express";
import multer from "multer";
import { asyncHandler } from "../../http/asyncHandler";
import { HttpError } from "../../http/errors";
import { requireAuth, requireWrite } from "../../middleware/auth";

const dir = path.join(process.cwd(), "uploads", "files");
mkdirSync(dir, { recursive: true });

const allowed = new Set([".jpg", ".jpeg", ".png", ".webp"]);

const upload = multer({
  storage: multer.diskStorage({
    destination: dir,
    filename(_req, file, callback) {
      const ext = path.extname(file.originalname).toLowerCase();
      callback(null, `${crypto.randomUUID()}${allowed.has(ext) ? ext : ".jpg"}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(_req, file, callback) {
    if (file.mimetype === "image/jpeg" || file.mimetype === "image/png" || file.mimetype === "image/webp") {
      callback(null, true);
      return;
    }
    callback(new Error("type"));
  },
});

export const uploadsRouter = Router();

uploadsRouter.post(
  "/",
  requireAuth,
  requireWrite,
  (req, res, next) => {
    upload.single("file")(req, res, (error) => {
      if (error) {
        next(new HttpError(400, "Зураг оруулж чадсангүй. 5MB хүртэл jpg, png, webp байна."));
        return;
      }
      next();
    });
  },
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, "Зураг сонгоно уу");
    res.status(201).json({ url: `/uploads/files/${req.file.filename}` });
  }),
);
