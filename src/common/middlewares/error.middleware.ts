import {
  Request,
  Response,
  NextFunction
} from "express";

import AppError from "../utils/AppError";

import ApiResponse from "../utils/ApiResponse";

import logger from "../logger/logger";

const errorMiddleware = (
  err: AppError,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const statusCode =
    err.statusCode && Number.isInteger(err.statusCode)
      ? err.statusCode
      : 500;

  /* ---------------------- Error Logging ---------------------- */

  logger.error(`
================ ERROR ================

Method   : ${req.method}
URL      : ${req.originalUrl}
Status   : ${statusCode}
Message  : ${err.message}

Stack:
${err.stack}

=======================================
  `);

  /* --------------------- Error Response --------------------- */

  const response = new ApiResponse(
    false,
    err.message || "Internal Server Error",
    null,
    {
      errors: err.errors || null,

      stack:
        process.env.NODE_ENV === "development"
          ? err.stack
          : undefined
    }
  );

  res.status(statusCode).json(response);
};

export default errorMiddleware;