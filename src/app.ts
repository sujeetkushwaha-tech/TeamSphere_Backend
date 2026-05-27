require('dotenv').config();
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";

import swaggerUi from "swagger-ui-express";
import swaggerSpec from "./config/swagger";
import errorMiddleware from "./common/middlewares/error.middleware";
import notFoundMiddleware from "./common/middlewares/notFound.middleware";

import authRoutes from "./modules/auth/auth.route";
import tenantRoutes from "./modules/tenant/tenant.routes";
import userRoutes from "./modules/user/user.routes";
import projectRoutes from "./modules/project/project.routes";
import taskRoutes from "./modules/task/task.routes";
import dashboardRoutes from "./modules/dashboard/dashboard.routes";
import permissionRoutes from "./modules/permission/permission.routes";
import roleRoutes from "./modules/role/role.routes";

import morganLogger from "./common/logger/morgan.logger";

const app = express();

/* -------------------------- Middlewares -------------------------- */

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  cors({
    origin: "http://localhost:3000",
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Tenant-ID"],
    credentials: true,
  }),
);
app.use(helmet());
app.use(cookieParser());
app.use(morganLogger);


// Rate limiting — stricter on auth (assignment bonus requirement)
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, max: 20,  message: { message: "Too many requests" } });
const apiLimiter  = rateLimit({ windowMs: 15 * 60 * 1000, max: 300, message: { message: "Too many requests" } });

/* ----------------------------- Health ---------------------------- */

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "TeamSphere API Running",
  });
});

/* ---------------------------- Swagger ---------------------------- */

app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));

/* ----------------------------- Routes ---------------------------- */

app.use("/api/v1/auth",        authLimiter, authRoutes);
app.use("/api/v1/tenants",     apiLimiter,  tenantRoutes);
app.use("/api/v1/users",       apiLimiter,  userRoutes);
app.use("/api/v1/roles",       apiLimiter,  roleRoutes);
app.use("/api/v1/permissions", apiLimiter,  permissionRoutes);
app.use("/api/v1/projects",    apiLimiter,  projectRoutes);
app.use("/api/v1/projects/:projectId/tasks", apiLimiter, taskRoutes);
app.use("/api/v1/dashboard",   apiLimiter,  dashboardRoutes);

/* --------------------------- Not Found --------------------------- */

app.use(notFoundMiddleware);

/* ------------------------- Global Error -------------------------- */

app.use(errorMiddleware);

export default app;
