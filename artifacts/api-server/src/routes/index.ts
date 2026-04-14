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

const router: IRouter = Router();

router.use(healthRouter);
router.use("/products", productsRouter);
router.use("/products/:id/price-history", priceHistoryRouter);
router.use("/stock-movements", stockMovementsRouter);
router.use(inventoryRouter);
router.use("/warehouses", warehousesRouter);
router.use("/orders", ordersRouter);
router.use("/categories", categoriesRouter);
router.use("/suppliers", suppliersRouter);
router.use("/dashboard", dashboardRouter);
router.use("/exchange-rates", exchangeRatesRouter);
router.use("/warehouse-receipts", warehouseReceiptsRouter);
router.use(storageRouter);
router.use("/products/:id/images", productImagesRouter);
router.use("/invoices", invoicesRouter);
router.use("/stock-counts", stockCountsRouter);

export default router;
