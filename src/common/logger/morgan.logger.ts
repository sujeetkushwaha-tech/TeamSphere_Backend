import morgan from "morgan";

import logger from "./logger";

const stream = {
  write: (message: string) => {
    logger.info(message.trim());
  }
};

const morganLogger = morgan(
  ":method :url :status :response-time ms",
  {
    stream
  }
);

export default morganLogger;