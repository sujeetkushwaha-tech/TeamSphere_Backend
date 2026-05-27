import { Router } from "express";
import {
  getUsers,
  getUserById,
  inviteUser,
  updateUser,
  changePassword,
  deleteUser,
} from "../user/user.controller";
import { tenantGuard } from "../../common/middlewares/tenant.middleware";

const router = Router();

// All user routes require tenant context
router.use(tenantGuard);

router.get("/", getUsers);
router.post("/invite", inviteUser);
router.patch("/me/password", changePassword);
router.get("/:id", getUserById);
router.patch("/:id", updateUser);
router.delete("/:id", deleteUser);

export default router;
