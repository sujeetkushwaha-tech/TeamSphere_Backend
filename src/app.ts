import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import swaggerUi from "swagger-ui-express";
import swaggerSpec from "./config/swagger";
import authRoutes from "./modules/auth/auth.route";
import errorMiddleware from "./common/middlewares/error.middleware";
import notFoundMiddleware from "./common/middlewares/notFound.middleware";

import morganLogger from "./common/logger/morgan.logger";

const app = express();

/* -------------------------- Middlewares -------------------------- */

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use(helmet());
app.use(cookieParser());
app.use(morganLogger);

/* ----------------------------- Health ---------------------------- */

app.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    message: "TeamSphere API Running"
  });
});

/* ---------------------------- Swagger ---------------------------- */

app.use(
  "/api-docs",
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec)
);

/* ----------------------------- Routes ---------------------------- */

app.use("/api/v1/auth", authRoutes);

/* --------------------------- Not Found --------------------------- */

app.use(notFoundMiddleware);

/* ------------------------- Global Error -------------------------- */

app.use(errorMiddleware);

export default app;