import nodemailer from "nodemailer";
import env from "../../config/env";
import logger from "../logger/logger";

export const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
});
