import { AUTH_MESSAGES } from "./auth.messages";
import { USER_MESSAGES } from "./user.messages";
import { PROJECT_MESSAGES } from "./project.messages";
import { TENANT_MESSAGES } from "./tenant.messages";

export const MESSAGES = {
  AUTH: AUTH_MESSAGES,
  USER: USER_MESSAGES,
  PROJECT: PROJECT_MESSAGES,
  TENANT: TENANT_MESSAGES,

  COMMON: {
    SUCCESS: "Operation completed successfully",
    ERROR: "Something went wrong",
    NOT_FOUND: "Resource not found",
    VALIDATION_FAILED: "Validation failed",
  },
};