import { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { User } from "../user/user.model";
import { Tenant } from "../tenant/tenant.model";

const ACCESS_SECRET  = process.env.JWT_ACCESS_SECRET!;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET!;

// Access token: 15 minutes (assignment requirement)
const signAccessToken = (userId: string, tenantId: string | null, role: string) =>
  jwt.sign({ userId, tenantId, role }, ACCESS_SECRET, { expiresIn: "15m" });

// Refresh token: 7 days (assignment requirement)
const signRefreshToken = (userId: string) =>
  jwt.sign({ userId }, REFRESH_SECRET, { expiresIn: "7d" });

// Store hashed refresh token for security
const hashToken = (token: string) =>
  crypto.createHash("sha256").update(token).digest("hex");

// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /api/auth/register
 * Creates Tenant + Admin user. Returns access + refresh tokens.
 */
export const registerTenant = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tenantName, slug, tenantEmail, adminName, adminEmail, adminPassword } = req.body;

    const existing = await Tenant.findOne({ slug, isDeleted: false });
    if (existing) {
      res.status(409).json({ message: "Tenant slug already in use" });
      return;
    }

    const tenant = await Tenant.create({
      name: tenantName, slug, email: tenantEmail, plan: "free", status: "active",
    });

    const hashed = await bcrypt.hash(adminPassword, 12);

    const user = await User.create({
      tenantId: tenant._id,
      name: adminName,
      email: adminEmail,
      password: hashed,
      role: "admin",
      status: "active",
    });

    const accessToken  = signAccessToken(String(user._id), String(tenant._id), user.role);
    const refreshToken = signRefreshToken(String(user._id));

    // Store hashed refresh token
    user.refreshToken = hashToken(refreshToken);
    user.lastLoginAt  = new Date();
    await user.save();

    res.status(201).json({
      message: "Tenant registered successfully",
      accessToken,
      refreshToken,
      tenant: { id: tenant._id, name: tenant.name, slug: tenant.slug },
      user:   { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * POST /api/auth/login
 * Tenant identified via X-Tenant-ID header (assignment spec).
 * Returns access token (15m) + refresh token (7d).
 */
export const login = async (req: Request, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    // Assignment spec: X-Tenant-ID header
    const tenantId = req.headers["x-tenant-id"] as string;
    if (!tenantId) {
      res.status(400).json({ message: "X-Tenant-ID header is required" });
      return;
    }

    const tenant = await Tenant.findOne({ _id: tenantId, status: "active", isDeleted: false });
    if (!tenant) {
      res.status(404).json({ message: "Tenant not found or inactive" });
      return;
    }

    const user = await User.findOne({ tenantId: tenant._id, email, isDeleted: false });
    if (!user || user.status === "inactive") {
      res.status(401).json({ message: "Invalid credentials or inactive account" });
      return;
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      res.status(401).json({ message: "Invalid credentials" });
      return;
    }

    const accessToken  = signAccessToken(String(user._id), String(tenant._id), user.role);
    const refreshToken = signRefreshToken(String(user._id));

    user.refreshToken = hashToken(refreshToken);
    user.lastLoginAt  = new Date();
    await user.save();

    res.status(200).json({
      message: "Login successful",
      accessToken,
      refreshToken,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
      tenant: { id: tenant._id, name: tenant.name, slug: tenant.slug },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * POST /api/auth/refresh
 * Exchange a valid refresh token for a new access token.
 */
export const refreshToken = async (req: Request, res: Response): Promise<void> => {
  try {
    const { refreshToken: token } = req.body;
    if (!token) {
      res.status(400).json({ message: "Refresh token is required" });
      return;
    }

    // Verify signature
    let payload: { userId: string };
    try {
      payload = jwt.verify(token, REFRESH_SECRET) as { userId: string };
    } catch {
      res.status(401).json({ message: "Invalid or expired refresh token" });
      return;
    }

    // Check hashed token matches what's stored
    const user = await User.findOne({
      _id: payload.userId,
      refreshToken: hashToken(token),
      isDeleted: false,
    });

    if (!user) {
      res.status(401).json({ message: "Refresh token revoked or user not found" });
      return;
    }

    // Issue new tokens (token rotation)
    const newAccessToken  = signAccessToken(String(user._id), String(user.tenantId), user.role);
    const newRefreshToken = signRefreshToken(String(user._id));

    user.refreshToken = hashToken(newRefreshToken);
    await user.save();

    res.status(200).json({
      accessToken:  newAccessToken,
      refreshToken: newRefreshToken,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * GET /api/auth/me
 */
export const getMe = async (req: Request, res: Response): Promise<void> => {
  try {
    const user = await User.findOne({ _id: req.userId, isDeleted: false })
      .select("-password -refreshToken")
      .populate("tenantId", "name slug plan status")
      .lean();

    if (!user) { res.status(404).json({ message: "User not found" }); return; }
    res.status(200).json({ user });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};

/**
 * POST /api/auth/logout
 * Revokes the refresh token stored in DB.
 */
export const logout = async (req: Request, res: Response): Promise<void> => {
  try {
    await User.findByIdAndUpdate(req.userId, { $set: { refreshToken: null } });
    res.status(200).json({ message: "Logged out successfully" });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Server error";
    res.status(500).json({ message });
  }
};