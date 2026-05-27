import { Router } from "express";
import {
  registerTenant,
  login,
  refreshToken,
  getMe,
  logout,
} from "../auth/auth.controller";
import { tenantGuard } from "../../common/middlewares/tenant.middleware";

const router = Router();

// Public
router.post("/register", registerTenant);
router.post("/login",    login);
router.post("/refresh",  refreshToken);

// Protected
router.get( "/me",     tenantGuard, getMe);
router.post("/logout", tenantGuard, logout);

export default router;
