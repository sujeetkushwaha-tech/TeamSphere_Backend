import winston from "winston";

const { combine, timestamp, errors, printf } =
  winston.format;

const logFormat = printf(
  ({
    level,
    message,
    timestamp,
    stack
  }: winston.Logform.TransformableInfo) => {
    return `${timestamp} [${level.toUpperCase()}]: ${
      stack || message
    }`;
  }
);

const logger: winston.Logger =
  winston.createLogger({
    level: "info",

    format: combine(
      timestamp(),

      errors({
        stack: true
      }),

      logFormat
    ),

    transports: [
      new winston.transports.Console(),

      new winston.transports.File({
        filename: "logs/error.log",
        level: "error"
      }),

      new winston.transports.File({
        filename: "logs/combined.log"
      })
    ]
  });

export default logger;