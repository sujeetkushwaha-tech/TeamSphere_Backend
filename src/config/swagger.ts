import swaggerJsDoc from "swagger-jsdoc";
import { Options } from "swagger-jsdoc";

const options: Options = {
  definition: {
    openapi: "3.0.0",

    info: {
      title: "TeamSphere API",
      version: "1.0.0",
      description:
        "Multi-Tenant Project Management System API"
    },

    servers: [
      {
        url: "http://localhost:8000/api/v1"
      }
    ],

    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT"
        }
      }
    },

    security: [
      {
        bearerAuth: []
      }
    ]
  },

  apis: [
    "./src/modules/**/*.ts"
  ]
};

const swaggerSpec = swaggerJsDoc(options);

export default swaggerSpec;