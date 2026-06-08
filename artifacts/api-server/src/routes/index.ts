import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import storageRouter from "./storage";
import subscriptionsRouter from "./subscriptions";
import adminRouter from "./admin";
import categoriesRouter from "./categories";
import productsRouter from "./products";
import suppliersRouter from "./suppliers";
import salesRouter from "./sales";
import purchasesRouter from "./purchases";
import staffRouter from "./staff";
import expensesRouter from "./expenses";
import returnsRouter from "./returns";
import dashboardRouter from "./dashboard";
import attendanceRouter from "./attendance";
import checklistsRouter from "./checklists";
import accountingRouter from "./accounting";
import customersRouter from "./customers";
import peopleRouter from "./people";
import fundTransfersRouter from "./fund-transfers";
import smsRouter from "./sms";
import ecommerceRouter from "./ecommerce";
import vouchersRouter from "./vouchers";
import giftRegistryRouter from "./gift-registry";
import { requireAuth, requireSubscription } from "../middleware/auth";

const router: IRouter = Router();

// Public routes
router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/ecommerce", ecommerceRouter);
router.use("/subscriptions", subscriptionsRouter);
router.use(requireAuth, storageRouter);

// Admin routes (auth only)
router.use("/admin", adminRouter);

// Protected business routes — require auth + active subscription
router.use("/categories", requireAuth, requireSubscription, categoriesRouter);
router.use("/products", requireAuth, requireSubscription, productsRouter);
router.use("/suppliers", requireAuth, requireSubscription, suppliersRouter);
router.use("/sales", requireAuth, requireSubscription, salesRouter);
router.use("/purchases", requireAuth, requireSubscription, purchasesRouter);
router.use("/staff", requireAuth, requireSubscription, staffRouter);
router.use("/expenses", requireAuth, requireSubscription, expensesRouter);
router.use("/returns", requireAuth, requireSubscription, returnsRouter);
router.use("/dashboard", requireAuth, requireSubscription, dashboardRouter);
router.use("/attendance", requireAuth, requireSubscription, attendanceRouter);
router.use("/checklists", requireAuth, requireSubscription, checklistsRouter);
router.use("/accounting", requireAuth, requireSubscription, accountingRouter);
router.use("/customers", requireAuth, requireSubscription, customersRouter);
router.use("/people", requireAuth, requireSubscription, peopleRouter);
router.use("/fund-transfers", requireAuth, requireSubscription, fundTransfersRouter);
router.use("/sms", requireAuth, requireSubscription, smsRouter);
router.use("/vouchers", requireAuth, requireSubscription, vouchersRouter);
router.use("/gift-registry", requireAuth, requireSubscription, giftRegistryRouter);

export default router;
