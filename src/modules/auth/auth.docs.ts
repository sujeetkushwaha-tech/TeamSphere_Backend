import {
  OpenAPIRegistry,
} from "@asteasolutions/zod-to-openapi";

import { loginSchema } from "./auth.schema";

export const authRegistry =
  new OpenAPIRegistry();

authRegistry.registerPath({
  method: "post",

  path: "/auth/login",

  tags: ["Auth"],

  summary: "Login User",

  request: {
    body: {
      content: {
        "application/json": {
          schema:
            loginSchema,
        },
      },
    },
  },

  responses: {
    200: {
      description:
        "Login successful",
    },
  },
});