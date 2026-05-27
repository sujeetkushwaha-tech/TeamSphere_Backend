import { Router } from "express";
import {
  getAllTenants,
  getTenantById,
  createTenant,
  updateTenant,
  deleteTenant,
} from "../tenant/tenant.controller";
import { tenantGuard, superAdminGuard } from "../../common/middlewares/tenant.middleware";

const router = Router();

// All tenant management routes are super-admin only
router.use(tenantGuard, superAdminGuard);

router.get( "/",    getAllTenants);
router.post("/",    createTenant);
router.get( "/:id", getTenantById);
router.patch("/:id", updateTenant);
router.delete("/:id", deleteTenant);

export default router;