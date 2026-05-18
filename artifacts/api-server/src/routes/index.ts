import { Router, type IRouter } from "express";
import healthRouter from "./health";
import categoriesRouter from "./categories";
import productsRouter from "./products";
import suppliersRouter from "./suppliers";
import salesRouter from "./sales";
import purchasesRouter from "./purchases";
import staffRouter from "./staff";
import expensesRouter from "./expenses";
import returnsRouter from "./returns";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/categories", categoriesRouter);
router.use("/products", productsRouter);
router.use("/suppliers", suppliersRouter);
router.use("/sales", salesRouter);
router.use("/purchases", purchasesRouter);
router.use("/staff", staffRouter);
router.use("/expenses", expensesRouter);
router.use("/returns", returnsRouter);
router.use("/dashboard", dashboardRouter);

export default router;
