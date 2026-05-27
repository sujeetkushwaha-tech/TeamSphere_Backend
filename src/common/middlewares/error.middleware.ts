import { Request, Response, NextFunction } from "express";

import AppError from "../utils/AppError";

import apiResponse from "../utils/apiResponse";

import logger from "../logger/logger";

const errorMiddleware = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  // MongoDB duplicate key → friendly 409
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue ?? {})[0] ?? "field";
    const value = err.keyValue?.[field];
    err = new AppError(`${field} "${value}" is already in use`, 409);
  }

  const statusCode =
    err.statusCode && Number.isInteger(err.statusCode) ? err.statusCode : 500;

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

  res.status(statusCode).json(
    apiResponse({
      success: false,
      message: err.message || "Internal Server Error",
      data: null,
      meta: {
        errors: err.errors || null,
        stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
      },
    }),
  );
};

export default errorMiddleware;
