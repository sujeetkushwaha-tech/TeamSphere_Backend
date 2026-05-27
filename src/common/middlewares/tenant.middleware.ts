import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { Tenant } from "../../modules/tenant/tenant.model";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;

interface JwtPayload {
  userId:   string;
  tenantId: string | null;
  role:     "super-admin" | "admin" | "manager" | "employee";
}

declare global {
  namespace Express {
    interface Request {
      userId:   string;
      tenantId: string | null;
      role:     "super-admin" | "admin" | "manager" | "employee";
    }
  }
}

/**
 * tenantGuard
 * Verifies JWT, resolves tenant from X-Tenant-ID header,
 * and attaches userId, tenantId, role to req.
 */
export const tenantGuard = async (
  req: Request, res: Response, next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      res.status(401).json({ message: "Missing authorization token" });
      return;
    }

    const token   = authHeader.split(" ")[1];
    const payload = jwt.verify(token, ACCESS_SECRET) as JwtPayload;

    if (payload.role === "super-admin") {
      req.userId   = payload.userId;
      req.tenantId = null;
      req.role     = "super-admin";
      return next();
    }

    if (!payload.tenantId) {
      res.status(403).json({ message: "No tenant context in token" });
      return;
    }

    // Verify tenant is still active
    const tenant = await Tenant.findOne({
      _id: payload.tenantId,
      status: "active",
      isDeleted: false,
    }).lean();

    if (!tenant) {
      res.status(403).json({ message: "Tenant not found or inactive" });
      return;
    }

    req.userId   = payload.userId;
    req.tenantId = payload.tenantId;
    req.role     = payload.role;
    next();
  } catch {
    res.status(401).json({ message: "Invalid or expired token" });
  }
};

/**
 * requireRole(...roles)
 * Usage: router.post("/projects", tenantGuard, requireRole("admin","manager"), handler)
 */
export const requireRole = (...roles: string[]) =>
  (req: Request, res: Response, next: NextFunction): void => {
    if (!roles.includes(req.role)) {
      res.status(403).json({
        message: `Access denied. Required role: ${roles.join(" or ")}`,
      });
      return;
    }
    next();
  };

export const superAdminGuard = (
  req: Request, res: Response, next: NextFunction
): void => {
  if (req.role !== "super-admin") {
    res.status(403).json({ message: "Super-admin access required" });
    return;
  }
  next();
};