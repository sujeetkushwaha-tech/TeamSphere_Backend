import { Router } from "express";
import {
  getRoles,
  getRoleById,
  createRole,
  updateRole,
  deleteRole,
} from "../role/role.controller"
import { tenantGuard } from "../../common/middlewares/tenant.middleware";

const router = Router();

router.use(tenantGuard);

router.get( "/",    getRoles);
router.post("/",    createRole);
router.get( "/:id", getRoleById);
router.patch("/:id", updateRole);
router.delete("/:id", deleteRole);

export default router;