import { Router } from "express";
import {
  getPermissions,
  getPermissionById,
  createPermission,
  updatePermission,
  deletePermission,
} from "../permission/permission.controller";
import { tenantGuard } from "../../common/middlewares/tenant.middleware";

const router = Router();

router.use(tenantGuard);

router.get( "/",    getPermissions);
router.post("/",    createPermission);
router.get( "/:id", getPermissionById);
router.patch("/:id", updatePermission);
router.delete("/:id", deletePermission);

export default router;