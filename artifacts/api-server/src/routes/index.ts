import { Router, type IRouter } from "express";
import healthRouter from "./health";
import productsRouter from "./products";
import stockMovementsRouter from "./stock-movements";
import inventoryRouter from "./inventory";
import warehousesRouter from "./warehouses";
import ordersRouter from "./orders";
import categoriesRouter from "./categories";
import suppliersRouter from "./suppliers";
import dashboardRouter from "./dashboard";
import priceHistoryRouter from "./price-history";
import exchangeRatesRouter from "./exchange-rates";
import warehouseReceiptsRouter from "./warehouse-receipts";
import storageRouter from "./storage";
import productImagesRouter from "./product-images";
import invoicesRouter from "./invoices";
import stockCountsRouter from "./stock-counts";
import trendyolRouter from "./trendyol";
import hepsiburadaRouter from "./hepsiburada";
import amazonRouter from "./amazon";
import ikasRouter from "./ikas";
import reportsRouter from "./reports";
import usersRouter from "./users";
import authRouter from "./auth";
import { requireAuth, requireRole } from "../middleware/auth";

const router: IRouter = Router();

// ─── Public ──────────────────────────────────────────────────────────────────
router.use(healthRouter);
router.use("/auth", authRouter);
router.use(storageRouter); // file serving is public

// ─── Protected ───────────────────────────────────────────────────────────────
router.use("/products", requireAuth, productsRouter);
router.use("/products/:id/price-history", requireAuth, priceHistoryRouter);
router.use("/products/:id/images", requireAuth, productImagesRouter);
router.use("/stock-movements", requireAuth, stockMovementsRouter);
router.use(requireAuth, inventoryRouter);
router.use("/warehouses", requireAuth, warehousesRouter);
router.use("/orders", requireAuth, ordersRouter);
router.use("/categories", requireAuth, categoriesRouter);
router.use("/suppliers", requireAuth, suppliersRouter);
router.use("/dashboard", requireAuth, dashboardRouter);
router.use("/exchange-rates", requireAuth, exchangeRatesRouter);
router.use("/warehouse-receipts", requireAuth, warehouseReceiptsRouter);
router.use("/invoices", requireAuth, invoicesRouter);
router.use("/stock-counts", requireAuth, stockCountsRouter);
router.use("/trendyol", requireAuth, requireRole("admin", "manager"), trendyolRouter);
router.use("/hepsiburada", requireAuth, requireRole("admin", "manager"), hepsiburadaRouter);
router.use("/amazon", requireAuth, requireRole("admin", "manager"), amazonRouter);
router.use("/ikas", requireAuth, requireRole("admin", "manager"), ikasRouter);
router.use("/reports", requireAuth, requireRole("admin", "manager", "viewer"), reportsRouter);
router.use("/users", requireAuth, requireRole("admin"), usersRouter);

export default router;
