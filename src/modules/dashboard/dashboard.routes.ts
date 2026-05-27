
import { Router } from "express";
import { getDashboard } from "./dashboard.controller";
import { tenantGuard } from "../../common/middlewares/tenant.middleware";

const router = Router();

// All roles can see the dashboard
router.get("/", tenantGuard, getDashboard);

export default router;