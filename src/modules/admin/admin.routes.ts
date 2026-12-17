import { Router } from "express";
import { asyncHandler } from "../../http/asyncHandler";
import { requireAuth, requireRole, requireWrite } from "../../middleware/auth";
import { getCatalog, overview, verifyProduct } from "../catalog/catalog.service";
import {
  clearFeatured,
  deleteBrand,
  deleteLog,
  deleteProduct,
  deleteStore,
  createSystemAdmin,
  createCategory,
  deleteCategory,
  deleteUser,
  listAuthentic,
  listCategories,
  listBrands,
  listFeatured,
  listLogs,
  listProducts,
  listStores,
  listUsers,
  readPage,
  setFeaturedWeek,
  updateBrand,
  updateCategory,
  updateLog,
  updateProduct,
  updateStore,
  updateUser,
} from "./admin.service";
import { readAdminCreate, readBrandEdit, readCategoryWrite, readFeaturedEdit, readLogEdit, readProductEdit, readStoreEdit, readUserEdit } from "./input";

export const adminRouter = Router();

adminRouter.use(requireAuth, requireRole("system_admin"));
adminRouter.use((req, res, next) => {
  if (req.method === "GET" || req.method === "HEAD") {
    next();
    return;
  }
  requireWrite(req, res, next);
});

adminRouter.get(
  "/overview",
  asyncHandler(async (_req, res) => {
    res.json(await overview());
  }),
);

adminRouter.get(
  "/stores",
  asyncHandler(async (req, res) => {
    res.json(await listStores(readPage(req.query.page)));
  }),
);

function readUserRole(value: unknown) {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === "system_admin" || raw === "store_admin") return raw;
  return undefined;
}

adminRouter.get(
  "/users",
  asyncHandler(async (req, res) => {
    res.json(await listUsers(readPage(req.query.page), readUserRole(req.query.role)));
  }),
);

adminRouter.post(
  "/users",
  asyncHandler(async (req, res) => {
    await createSystemAdmin(req.auth!.id, readAdminCreate(req.body));
    res.status(201).json({ ok: true });
  }),
);

adminRouter.get(
  "/products",
  asyncHandler(async (req, res) => {
    res.json(await listProducts(readPage(req.query.page)));
  }),
);

adminRouter.get(
  "/brands",
  asyncHandler(async (req, res) => {
    res.json(await listBrands(readPage(req.query.page)));
  }),
);

adminRouter.get(
  "/featured",
  asyncHandler(async (req, res) => {
    res.json(await listFeatured(readPage(req.query.page)));
  }),
);

adminRouter.get(
  "/logs",
  asyncHandler(async (req, res) => {
    res.json(await listLogs(readPage(req.query.page)));
  }),
);

adminRouter.get(
  "/authentic",
  asyncHandler(async (req, res) => {
    res.json(await listAuthentic(readPage(req.query.page)));
  }),
);

adminRouter.get(
  "/categories",
  asyncHandler(async (_req, res) => {
    res.json(await listCategories());
  }),
);

adminRouter.post(
  "/categories",
  asyncHandler(async (req, res) => {
    await createCategory(req.auth!.id, readCategoryWrite(req.body));
    res.status(201).json({ ok: true });
  }),
);

adminRouter.patch(
  "/categories/:id",
  asyncHandler(async (req, res) => {
    await updateCategory(req.auth!.id, String(req.params.id), readCategoryWrite(req.body));
    res.status(204).send();
  }),
);

adminRouter.delete(
  "/categories/:id",
  asyncHandler(async (req, res) => {
    await deleteCategory(req.auth!.id, String(req.params.id));
    res.status(204).send();
  }),
);

adminRouter.get(
  "/catalog",
  asyncHandler(async (_req, res) => {
    res.json(await getCatalog());
  }),
);

adminRouter.post(
  "/products/:id/verify",
  asyncHandler(async (req, res) => {
    await verifyProduct(req.auth!.id, String(req.params.id));
    res.status(204).send();
  }),
);

adminRouter.patch(
  "/stores/:id",
  asyncHandler(async (req, res) => {
    await updateStore(req.auth!.id, String(req.params.id), readStoreEdit(req.body));
    res.status(204).send();
  }),
);

adminRouter.delete(
  "/stores/:id",
  asyncHandler(async (req, res) => {
    await deleteStore(req.auth!.id, String(req.params.id));
    res.status(204).send();
  }),
);

adminRouter.patch(
  "/users/:id",
  asyncHandler(async (req, res) => {
    await updateUser(req.auth!.id, String(req.params.id), readUserEdit(req.body));
    res.status(204).send();
  }),
);

adminRouter.delete(
  "/users/:id",
  asyncHandler(async (req, res) => {
    await deleteUser(req.auth!.id, String(req.params.id));
    res.status(204).send();
  }),
);

adminRouter.patch(
  "/products/:id",
  asyncHandler(async (req, res) => {
    await updateProduct(req.auth!.id, String(req.params.id), readProductEdit(req.body));
    res.status(204).send();
  }),
);

adminRouter.delete(
  "/products/:id",
  asyncHandler(async (req, res) => {
    await deleteProduct(req.auth!.id, String(req.params.id));
    res.status(204).send();
  }),
);

adminRouter.patch(
  "/brands/:id",
  asyncHandler(async (req, res) => {
    await updateBrand(req.auth!.id, String(req.params.id), readBrandEdit(req.body));
    res.status(204).send();
  }),
);

adminRouter.delete(
  "/brands/:id",
  asyncHandler(async (req, res) => {
    await deleteBrand(req.auth!.id, String(req.params.id));
    res.status(204).send();
  }),
);

adminRouter.patch(
  "/featured/:id",
  asyncHandler(async (req, res) => {
    const input = readFeaturedEdit(req.body);
    await setFeaturedWeek(req.auth!.id, String(req.params.id), input.featuredWeek);
    res.status(204).send();
  }),
);

adminRouter.delete(
  "/featured/:id",
  asyncHandler(async (req, res) => {
    await clearFeatured(req.auth!.id, String(req.params.id));
    res.status(204).send();
  }),
);

adminRouter.patch(
  "/logs/:id",
  asyncHandler(async (req, res) => {
    const input = readLogEdit(req.body);
    await updateLog(req.auth!.id, String(req.params.id), input.detail);
    res.status(204).send();
  }),
);

adminRouter.delete(
  "/logs/:id",
  asyncHandler(async (req, res) => {
    await deleteLog(req.auth!.id, String(req.params.id));
    res.status(204).send();
  }),
);
